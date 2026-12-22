import {
  AddEquation, ClampToEdgeWrapping, Color, CustomBlending, DoubleSide, GLSL3, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, MinEquation,
  OneFactor, OrthographicCamera, RawShaderMaterial, Scene, SrcColorFactor, Vector3, Vector4, WebGLRenderTarget, ZeroFactor,
  type BufferGeometry, type IUniform, type Texture, type WebGLRenderer,
} from 'three';
import { ASSEMBLE, PIGMENT, TINTS } from './shaders';

/** One rigid piece of a sculpture: its geometry, where it is, and points that bound it. */
export interface Part {
  opaque?: BufferGeometry | undefined;
  glass?: BufferGeometry | undefined;
  points: Float32Array;
  radius: number;
  world: Matrix4;
  assemble: IUniform<number>;
  from: IUniform<Vector3>;
  picture: IUniform<Texture | null>;
  frame: Vector4;
  hidden?: boolean;
}
export type LightNow = { dir: Vector3 } | { pos: Vector3 };

const VERT = /* glsl */ `
precision highp float;
in vec3 position; in vec3 normal; in vec4 shard; in vec2 target;
uniform mat4 uM, uWorld; out float vZ; out vec2 vT; out float vK;
${ASSEMBLE}
void main() {
  vec3 p = position, n = normal; assemble(p, n, shard);
  vec4 c = uM * uWorld * vec4(p, 1.0);
  vZ = c.z; vT = target; vK = shard.w;
  gl_Position = vec4(c.xy * 2.0 - c.w, 0.0, c.w);
}`;
const WHITE = new Color(1, 1, 1);

export const mapTarget = (w: number, h: number, samples: number): WebGLRenderTarget =>
  new WebGLRenderTarget(w, h, { samples, depthBuffer: false, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, wrapS: ClampToEdgeWrapping, wrapT: ClampToEdgeWrapping });

/**
 * What a sculpture does to light passing through it, seen from the light.
 * RGB: transmittance (opaque 0, glass its colour, multiplied where shards overlap). A: nearest opaque depth.
 * It holds nothing but the geometry on screen, projected.
 */
export class ShadowMap {
  readonly matrix = new Matrix4();
  /** on, depth range (m), mean depth 0..1, tangent of the light's half-angle */
  readonly info = new Vector4(0, 1, 0.5, 0.0047);
  readonly size = new Vector4(1, 1, 1, 1);
  readonly texture: IUniform<Texture | null> = { value: null };
  private scene = new Scene();
  private cam = new OrthographicCamera();
  private meshes: { mesh: Mesh; part: Part }[] = [];
  private r = new Vector3(); private s = new Vector3(); private f = new Vector3(); private v = new Vector3();

  constructor(private gl: WebGLRenderer, private parts: Part[]) {
    const blend = { blending: CustomBlending, blendEquation: AddEquation, blendSrc: ZeroFactor, blendDst: SrcColorFactor, blendEquationAlpha: MinEquation, blendSrcAlpha: OneFactor, blendDstAlpha: OneFactor } as const;
    for (const p of parts) {
      const base = { glslVersion: GLSL3, vertexShader: VERT, side: DoubleSide, depthTest: false, depthWrite: false, transparent: true, ...blend, uniforms: { uM: { value: this.matrix }, uWorld: { value: p.world }, uAssemble: p.assemble, uFrom: p.from, uPicture: p.picture, uFrame: { value: p.frame } } } as const;
      if (p.opaque) this.put(p, p.opaque, new RawShaderMaterial({ ...base, fragmentShader: 'precision highp float; in float vZ; out vec4 o; void main() { o = vec4(0.0, 0.0, 0.0, vZ); }' }), 0);
      if (p.glass) this.put(p, p.glass, new RawShaderMaterial({
        ...base, fragmentShader: `precision highp float; precision highp sampler2D; in float vZ; in vec2 vT; in float vK; out vec4 o; uniform sampler2D uPicture; uniform vec4 uFrame;
        ${TINTS}
        void main() { vec3 c = vK < 3.0 ? texture(uPicture, (vT - uFrame.xy) / uFrame.zw).rgb : tint(fract(vK)); if (vK < 3.0) c = pow(c, vec3(${PIGMENT.toFixed(2)})); o = vec4(c, 1.0); }`,
      }), 1);
    }
  }
  private put(part: Part, g: BufferGeometry, m: RawShaderMaterial, order: number): void {
    const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = order; mesh.matrixAutoUpdate = false;
    this.scene.add(mesh); this.meshes.push({ mesh, part });
  }

  /** Compile without holding up the page. */
  ready(): Promise<unknown> { return this.gl.compileAsync(this.scene, this.cam); }

  /** Fit the map tightly around the shards as seen from the light, then draw it into `target`. */
  draw(target: WebGLRenderTarget, light: LightNow): void {
    const { r, s, f, v } = this, on = this.parts.filter((p) => !p.hidden), e = 'pos' in light ? light.pos : null;
    if (e) {
      let n = 0; f.set(0, 0, 0);
      for (const p of on) for (let i = 0; i < p.points.length; i += 3) { f.add(v.set(p.points[i]!, p.points[i + 1]!, p.points[i + 2]!).applyMatrix4(p.world)); n++; }
      f.multiplyScalar(1 / Math.max(1, n)).sub(e).normalize();
    } else f.copy((light as { dir: Vector3 }).dir).normalize();
    r.set(-f.z, 0, f.x); if (r.lengthSq() < 1e-6) r.set(1, 0, 0); r.normalize(); s.crossVectors(r, f);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity, zs = 0, n = 0;
    for (const p of on) {
      const pad = p.radius * 1.02 + (1 - p.assemble.value) * 16, P = p.points;
      for (let i = 0; i < P.length; i += 3) {
        v.set(P[i]!, P[i + 1]!, P[i + 2]!).applyMatrix4(p.world); if (e) v.sub(e);
        const z = Math.max(v.dot(f), e ? 0.3 : -Infinity), k = e ? 1 / z : 1, q = e ? pad / z : pad, x = v.dot(r) * k, y = v.dot(s) * k;
        if (x - q < x0) x0 = x - q; if (x + q > x1) x1 = x + q; if (y - q < y0) y0 = y - q; if (y + q > y1) y1 = y + q;
        if (z - pad < z0) z0 = z - pad; if (z + pad > z1) z1 = z + pad; zs += z; n++;
      }
    }
    if (!n) { this.info.x = 0; return; }
    const W = x1 - x0, H = y1 - y0, R = z1 - z0, mean = zs / n;
    if (e) {
      const tr = -e.dot(r), ts = -e.dot(s), tf = -e.dot(f);
      this.matrix.set((r.x - x0 * f.x) / W, (r.y - x0 * f.y) / W, (r.z - x0 * f.z) / W, (tr - x0 * tf) / W, (s.x - y0 * f.x) / H, (s.y - y0 * f.y) / H, (s.z - y0 * f.z) / H, (ts - y0 * tf) / H, f.x / R, f.y / R, f.z / R, (tf - z0) / R, f.x, f.y, f.z, tf);
    } else this.matrix.set(r.x / W, r.y / W, r.z / W, -x0 / W, s.x / H, s.y / H, s.z / H, -y0 / H, f.x / R, f.y / R, f.z / R, -z0 / R, 0, 0, 0, 1);
    this.size.set(W, H, target.width, target.height);
    this.info.set(1, R, (mean - z0) / R, this.info.w);
    this.texture.value = target.texture;
    for (const q of this.meshes) q.mesh.visible = !q.part.hidden;
    const gl = this.gl, old = gl.getRenderTarget();
    gl.setRenderTarget(target); gl.setClearColor(WHITE, 1); gl.clear(true, false, false);
    gl.render(this.scene, this.cam); gl.setRenderTarget(old);
  }
  dispose(): void { for (const { mesh } of this.meshes) (mesh.material as RawShaderMaterial).dispose(); }
}
