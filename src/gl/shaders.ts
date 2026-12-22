/** GLSL shared by every material. All colour maths is linear; `finish` converts for display. */
export const COMMON = /* glsl */ `
precision highp float;
precision highp sampler2D;
uniform vec3 uSun;        // direction light travels
uniform vec3 uSunCol;     // sun irradiance (on a surface facing it)
uniform vec3 uZenith, uHorizon, uGlow, uAmbient, uBounce;
uniform vec3 uEye;
uniform float uFog, uGlowSize;
uniform vec4 uTorch;      // xyz position, w intensity
uniform vec3 uTorchDir;
uniform sampler2D uNoise;

vec3 sky(vec3 d) {
  float h = max(d.y, 0.0);
  vec3 c = mix(uHorizon, uZenith, 1.0 - exp(-h * 3.2));
  float s = max(dot(d, -uSun), 0.0);
  float low = exp(-h * 5.0);
  return c + uGlow * (pow(s, 6.0) * 0.35 * (0.4 + low) + pow(s, 60.0) * 0.5 + pow(s, 900.0 / uGlowSize) * 1.5 + pow(s, 9000.0) * 6.0);
}
vec3 fogged(vec3 c, vec3 p) {
  vec3 v = p - uEye; float d = length(v);
  float f = (1.0 - exp(-pow(d * uFog, 1.6))) * mix(1.0, 0.2, smoothstep(0.25, 0.8, -v.y / d)); // haze lies low: looking down, the air is clear
  vec3 h = normalize(vec3(v.x, max(v.y, 0.0) + 0.012 * d, v.z));
  return mix(c, sky(h), f);
}
float hash12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 finish(vec3 c) {
  c = max(c, 0.0);
  c = mix(c, 0.72 + (1.0 - exp(-(c - 0.72) / 0.30)) * 0.30, step(0.72, c)); // soft shoulder only
  c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  return c + (hash12(gl_FragCoord.xy) - 0.5) / 255.0 * 1.5;
}
`;

/** Reading the transmittance maps. Slot count is fixed; an unused slot has w = 0. */
export const SHADOW = /* glsl */ `
#define SLOTS 2
uniform sampler2D uMap0, uMap1;
uniform mat4 uMapM[SLOTS];
uniform vec4 uMapInfo[SLOTS]; // x: on, y: depth range (m), z: mean occluder depth 0..1, w: light half-angle (tan)
uniform vec4 uMapSize[SLOTS]; // xy: metres covered (per metre of distance for a torch), zw: texels
uniform vec3 uBoxMin[6], uBoxMax[6];
uniform vec4 uBoxRot[6];      // xz centre, cos, sin of yaw
uniform int uBoxes, uTaps;

vec4 tap(sampler2D m, vec2 uv, float lod) { return textureLod(m, uv, lod); }
vec3 readMap(sampler2D m, int i, vec3 p, float soft) {
  if (uMapInfo[i].x < 0.5) return vec3(1.0);
  vec4 c = uMapM[i] * vec4(p, 1.0);
  if (c.w <= 0.0) return vec3(1.0);
  vec2 uv = c.xy / c.w;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return vec3(1.0);
  float z = c.z;                                   // metres along the ray / range
  vec2 m2uv = 1.0 / (uMapSize[i].xy * c.w);        // a torch's map spreads with distance
  float far = max(z - uMapInfo[i].z, 0.02) * uMapInfo[i].y * uMapInfo[i].w * soft;
  // open ground, by far the most of the frame: one coarse look is enough to know nothing is overhead (or nothing gets through)
  vec4 wide = tap(m, uv, log2(max(2.0, 2.5 * far * max(m2uv.x * uMapSize[i].z, m2uv.y * uMapSize[i].w))));
  if (min(min(wide.r, wide.g), min(wide.b, wide.a)) > 0.997) return vec3(1.0);
  if (max(wide.r, max(wide.g, wide.b)) < 0.003) return vec3(0.0);
  float near = 1.0;
  for (int k = 0; k < 4; k++) {
    float a = float(k) * 1.5708 + 0.4;
    near = min(near, tap(m, uv + vec2(cos(a), sin(a)) * far * m2uv, 2.0).a);
  }
  near = min(near, tap(m, uv, 1.0).a);
  float occ = near < 0.96 ? near : uMapInfo[i].z;
  float rad = clamp((z - occ) * uMapInfo[i].y, 0.05, 40.0) * uMapInfo[i].w * soft;
  vec2 r = rad * m2uv;
  float lod = max(0.0, log2(max(r.x * uMapSize[i].z, r.y * uMapSize[i].w) * 0.45));
  vec3 s = vec3(0.0);
  float n = float(uTaps);
  for (int k = 0; k < 16; k++) {
    if (k >= uTaps) break;
    float f = (float(k) + 0.5) / n, a = float(k) * 2.399963;
    s += tap(m, uv + vec2(cos(a), sin(a)) * sqrt(f) * r, lod).rgb;
  }
  return s / n;
}
/** Slabs are simple enough to trace exactly. */
float boxes(vec3 p, vec3 l) {
  float v = 1.0;
  for (int i = 0; i < 6; i++) {
    if (i >= uBoxes) break;
    vec4 R = uBoxRot[i];
    vec3 q = p - vec3(R.x, 0.0, R.y), o = vec3(q.x * R.z - q.z * R.w, q.y, q.x * R.w + q.z * R.z);
    if (all(lessThan(abs(o.xz), uBoxMax[i].xz))) continue; // nothing visible is inside a wall: at its foot this is only a pixel centre just over the line
    vec3 d = vec3(l.x * R.z - l.z * R.w, l.y, l.x * R.w + l.z * R.z);
    d += (1.0 - abs(sign(d))) * 1e-5;
    vec3 a = (uBoxMin[i] - o) / d, b = (uBoxMax[i] - o) / d, t0 = min(a, b), t1 = max(a, b);
    float n = max(max(t0.x, t0.y), t0.z), f = min(min(t1.x, t1.y), t1.z);
    if (f > 0.02 && n > -0.02) v = min(v, 1.0 - smoothstep(-0.004, 0.012, (f - n) / (1.0 + max(n, 0.0)) ));
  }
  return v;
}
vec3 lightAt(vec3 p, float soft) { return readMap(uMap0, 0, p, soft) * readMap(uMap1, 1, p, soft); }
`;

/** Moves shards between scattered (0) and in place (1). Shared by the beauty and the shadow pass, so they always agree. */
export const ASSEMBLE = /* glsl */ `
uniform float uAssemble;
uniform vec3 uFrom;
mat3 spin(vec3 k, float a) { float c = cos(a), s = sin(a), t = 1.0 - c; return mat3(t*k.x*k.x+c, t*k.x*k.y+s*k.z, t*k.x*k.z-s*k.y, t*k.x*k.y-s*k.z, t*k.y*k.y+c, t*k.y*k.z+s*k.x, t*k.x*k.z+s*k.y, t*k.y*k.z-s*k.x, t*k.z*k.z+c); }
void assemble(inout vec3 p, inout vec3 n, vec4 shard) {
  if (uAssemble >= 1.0) return;
  float k = fract(shard.w);
  float t = clamp(uAssemble * 1.8 - k * 0.8, 0.0, 1.0); t = 1.0 - pow(1.0 - t, 3.0);
  vec3 ax = normalize(vec3(k - 0.5, fract(k * 7.13) - 0.5, fract(k * 13.7) - 0.5) + 1e-3);
  mat3 R = spin(ax, (1.0 - t) * 5.0);
  vec3 off = vec3(fract(k * 23.1) - 0.5, fract(k * 51.7) * 0.6, fract(k * 91.3) - 0.5) * vec3(26.0, 14.0, 16.0) + uFrom;
  p = shard.xyz + R * (p - shard.xyz) * mix(0.35, 1.0, t) + off * (1.0 - t);
  n = R * n;
}
`;

/** Painted glass is a dense pigment, because the wall's own skylight pales whatever lands on it. Light passing through = painting ^ PIGMENT. */
export const PIGMENT = 1.7;
/** Glass tints for shards that are not carrying a picture. */
export const TINTS = /* glsl */ `
vec3 tint(float k) {
  k = fract(k * 6.0 + 0.001) + floor(k * 6.0);
  if (k < 1.0) return vec3(0.02, 0.16, 0.62);
  if (k < 2.0) return vec3(0.86, 0.10, 0.05);
  if (k < 3.0) return vec3(0.98, 0.58, 0.02);
  if (k < 4.0) return vec3(0.02, 0.42, 0.36);
  if (k < 5.0) return vec3(0.90, 0.24, 0.36);
  return vec3(0.12, 0.52, 0.80);
}
`;
