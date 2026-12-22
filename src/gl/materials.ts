import { DoubleSide, GLSL3, RawShaderMaterial, type IUniform, type Texture, type Vector4 } from 'three';
import { ASSEMBLE, COMMON, SHADOW, TINTS } from './shaders';

export type Uniforms = Record<string, IUniform>;

const WORLD_VERT = /* glsl */ `
in vec3 position; in vec3 normal; in vec2 uv;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
out vec3 vP, vN; out vec2 vUv;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = mat3(modelMatrix) * normal; vUv = uv; gl_Position = projectionMatrix * viewMatrix * w; }`;

const raw = (o: { vertexShader: string; fragmentShader: string; uniforms: Uniforms; defines?: Record<string, unknown> }) => {
  return new RawShaderMaterial({ glslVersion: GLSL3, defines: {}, ...o });
};

/** Pale mineral stone, for the plaza (mode 0) and for slabs (mode 1). Receives every shadow. */
export const stoneMaterial = (shared: Uniforms, own: Uniforms, slab: boolean) => raw({
  vertexShader: WORLD_VERT, uniforms: { ...shared, ...own }, defines: slab ? { SLAB: 1 } : {},
  fragmentShader: `${COMMON}${SHADOW}
in vec3 vP, vN; in vec2 vUv; out vec4 outColor;
uniform vec3 uStone; uniform float uLift, uSoft; uniform vec2 uHalf;
void main() {
  vec3 N = normalize(vN), V = normalize(uEye - vP), L = -uSun;
  float dist = length(uEye - vP);
#ifdef SLAB
  vec3 a = abs(N); vec2 q = a.x > .5 ? vP.zy : a.y > .5 ? vP.xz : vP.xy;
#else
  vec2 q = vP.xz;
#endif
  vec4 n1 = texture(uNoise, q * 0.021), n2 = texture(uNoise, q * 0.17 + 0.3), n3 = texture(uNoise, q * 0.9);
  float tone = 1.0 + (n1.r - 0.5) * 0.10 + (n2.a - 0.5) * 0.05 + (n3.g - 0.5) * 0.055 - n3.b * 0.05;
#ifndef SLAB
  // paving: rings and hour lines of the dial, cut as fine open joints
  float r = length(q), ring = abs(fract(r / 9.0) - 0.5) * 9.0, an = atan(q.y, q.x) * 3.8197186, ray = abs(fract(an) - 0.5) * r * 0.2617994;
  float w = max(0.012, dist * 0.0009), j = max(1.0 - smoothstep(w * 0.5, w * 1.6, 4.5 - ring), 1.0 - smoothstep(w * 0.5, w * 1.6, r * 0.1309 - ray));
  float down = smoothstep(0.35, 0.8, V.y), cut = step(4.0, r);
  tone *= 1.0 - j * mix(0.16 * exp(-dist * 0.022), 0.15, down) * cut;
  tone *= 1.0 + (hash12(vec2(floor(r / 9.0), floor(an) + 40.0)) - 0.5) * 0.05 * down * cut; // each paving stone its own shade, seen from above
#endif
  vec3 alb = uStone * tone;
  float ndl = max(dot(N, L), 0.0);
#ifndef SLAB
  ndl *= uLift;
#else
  ndl *= 1.1;
#endif
  // by night the sculptures stand in the torch, not the sun
  vec3 thru = lightAt(vP + N * 0.01, uSoft), vis = uTorch.w > 0.0 ? vec3(1.0) : ndl > 0.0 ? thru * boxes(vP + N * 0.01, L) : vec3(0.0);
  float ao = 1.0;
#ifdef SLAB
  ao *= 1.0 - 0.28 * exp(-max(vP.y, 0.0) * 1.4) * (1.0 - a_y(N));
  vec3 amb = mix(uBounce * 0.25 + uAmbient * 0.75, uAmbient, N.y * 0.5 + 0.5) * 0.84;
#else
  for (int i = 0; i < 6; i++) { if (i >= uBoxes) break; vec4 R = uBoxRot[i]; vec2 d = vP.xz - R.xy; vec2 o = abs(vec2(d.x * R.z - d.y * R.w, d.x * R.w + d.y * R.z)) - uBoxMax[i].xz; ao *= 1.0 - 0.34 * exp(-length(max(o, 0.0)) * 1.1) * smoothstep(0.0, 2.0, uBoxMax[i].y); }
  vec3 amb = uAmbient;
#endif
  vec3 H = normalize(L + V);
  float sheen = pow(max(dot(N, H), 0.0), 42.0) * 0.10 * (0.6 + n2.g);
  // looking into the sun, stone throws light forward: a broad glow that every shadow cuts a hole in
  float ahead = pow(max(dot(-V, L), 0.0), 5.0) * pow(1.0 - max(dot(N, V), 0.0), 2.0) * (0.75 + 0.5 * n3.g);
  vec3 c = alb * (amb * ao + uSunCol * ndl * vis) + mix(uSunCol, vec3(dot(uSunCol, vec3(0.33))), 0.6) * vis * (sheen + ahead * 1.1) * step(0.001, dot(N, L));
#ifdef TORCH
  if (uTorch.w > 0.0) {
  vec3 tl = uTorch.xyz - vP; float td = length(tl); tl /= td;
  float cone = smoothstep(0.55, 0.96, dot(-tl, uTorchDir));
  c += alb * vec3(1.0, 0.86, 0.68) * uTorch.w * max(dot(N, tl), 0.0) * cone / (1.0 + td * td * 0.012) * thru;
  }
#endif
#ifdef SLAB
  outColor = vec4(finish(fogged(c, vP)), 1.0);
#else
  outColor = vec4(finish(mix(c, fogged(c, vP), 0.88)), 1.0); // never quite gone: leaves a horizon
#endif
}`.replace('void main() {', 'float a_y(vec3 n) { return abs(n.y); }\nvoid main() {'),
});

/** The shards. Opaque covers plaster and aluminium; glass is drawn after, blended. */
export const shardMaterial = (shared: Uniforms, own: Uniforms & { uPicture: IUniform<Texture | null>; uFrame: IUniform<Vector4> }, glass: boolean) => {
  const m = raw({
    uniforms: { ...shared, ...own }, defines: glass ? { TORCH: 1, GLASS: 1 } : { TORCH: 1 },
    vertexShader: `in vec3 position; in vec3 normal; in vec4 shard; in vec2 target;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; out vec3 vP, vN; out vec2 vT; flat out float vK;
${ASSEMBLE}
void main() { vec3 p = position, n = normal; assemble(p, n, shard); vec4 w = modelMatrix * vec4(p, 1.0); vP = w.xyz; vN = mat3(modelMatrix) * n; vT = target; vK = shard.w; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${COMMON}${TINTS}
in vec3 vP, vN; in vec2 vT; flat in float vK; out vec4 outColor;
uniform sampler2D uPicture, uSelf; uniform vec4 uFrame, uSelfInfo; uniform mat4 uSelfM;
void main() {
  vec3 V = normalize(uEye - vP), N = normalize(vN), L = -uSun; if (dot(N, V) < 0.0) N = -N;
  float k = fract(vK), m = floor(vK), nl = dot(N, L), F = pow(1.0 - max(dot(N, V), 0.0), 5.0);
  vec3 R = reflect(-V, N), env = R.y > 0.0 ? sky(R) : mix(uBounce, sky(vec3(R.x, 0.02, R.z)), exp(R.y * 3.0));
  vec3 amb = mix(uBounce, uAmbient, N.y * 0.5 + 0.5);
  // against the light: faces fall to silhouette, edges and near edge-on faces catch the sun
  float back = smoothstep(0.55, 0.97, dot(-V, L)), rim = pow(1.0 - max(dot(N, V), 0.0), 5.0) * back;
  amb = mix(amb, uAmbient * 0.42, 0.85 * back); env *= 1.0 - 0.5 * back;
#ifdef TORCH
  vec3 tl = uTorch.xyz - vP; float td = length(tl); tl /= td; vec3 tc = vec3(1.0, 0.86, 0.68) * uTorch.w * smoothstep(0.55, 0.96, dot(-tl, uTorchDir)) / (1.0 + td * td * 0.012);
#endif
#ifdef GLASS
  vec3 c = m < 2.5 ? texture(uPicture, (vT - uFrame.xy) / uFrame.zw).rgb : tint(k);
  vec3 through = sky(vec3(-V.x, abs(V.y) * 0.4 + 0.05, -V.z));
  vec3 lit = c * (through * 0.55 + uSunCol * (0.3 + 0.9 * abs(nl) + 1.2 * back) );
#ifdef TORCH
  lit += c * tc * 0.6;
#endif
  float spec = pow(max(dot(R, L), 0.0), 240.0) * 3.0;
  vec3 g = mix(lit, env, 0.05 + 0.75 * F) + uSunCol * spec;
  outColor = vec4(finish(mix(fogged(g, vP), g, 0.6 * back)), mix(0.80, 0.93, back) + 0.2 * F * (1.0 - back)); // lit glass burns through haze
#else
  float vis = 1.0;
  if (uSelfInfo.x > 0.5) {
    vec4 s = uSelfM * vec4(vP + N * 0.02, 1.0); vec2 q = s.xy / s.w; float a = 0.0;
    for (int i = 0; i < 4; i++) a += step(s.z - 0.28 / uSelfInfo.y, textureLod(uSelf, q + (vec2(i & 1, i >> 1) - 0.5) * 0.0025, 0.0).a);
    vis = a * 0.25;
  }
  float g = texture(uNoise, vP.xy * 0.6 + vP.z * 0.37).g - 0.5;
  vec3 c;
  if (m < 0.5) {
    vec3 alb = vec3(0.90, 0.885, 0.86) * (0.90 + 0.12 * k + g * 0.07);
    c = alb * (amb + uSunCol * 1.3 * max(nl, 0.0) * vis);
#ifdef TORCH
    c += alb * tc * (max(dot(N, tl), 0.0) + 0.16); // light off the wall, so a shard never looks like its own shadow
#endif
  } else {
    float br = texture(uNoise, vec2(vP.y * 3.1 + k * 7.0, vP.x * 0.08)).g - 0.5;
    vec3 alb = vec3(0.70, 0.715, 0.74) * (0.82 + 0.2 * k);
    float sp = pow(max(dot(normalize(N + br * 0.16), normalize(L + V)), 0.0), 34.0);
    c = alb * (env * (0.62 + br * 0.25) + amb * 0.22 + uSunCol * vis * (max(nl, 0.0) * 0.45 + sp * 2.4));
#ifdef TORCH
    c += alb * tc * (0.2 + max(dot(N, tl), 0.0) * 0.5 + pow(max(dot(N, normalize(tl + V)), 0.0), 40.0));
#endif
  }
  c += uSunCol * vec3(1.0, 0.80, 0.58) * (0.4 + 0.6 * vis) * rim * 6.0;
  outColor = vec4(finish(fogged(c, vP)), 1.0);
#endif
}`,
  });
  m.side = DoubleSide;
  if (glass) { m.transparent = true; m.depthWrite = false; }
  return m;
};

export const skyMaterial = (shared: Uniforms) => {
  const m = raw({
    uniforms: shared,
    vertexShader: `in vec3 position; uniform mat4 viewMatrix, projectionMatrix; out vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `${COMMON} in vec3 vD; out vec4 outColor; void main() { vec3 d = normalize(vD); d.y = max(d.y, 0.0) + 0.012; outColor = vec4(finish(sky(normalize(d))), 1.0); }`,
  });
  m.side = DoubleSide; m.depthWrite = false;
  return m;
};
