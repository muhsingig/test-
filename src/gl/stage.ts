import {
  BoxGeometry, Color, IcosahedronGeometry, LinearSRGBColorSpace, Matrix4, Mesh, PerspectiveCamera, PlaneGeometry, Scene, Vector2, Vector3, Vector4, WebGLRenderer, type WebGLRenderTarget,
  type IUniform,
} from 'three';
import { groundLift, makeEnv, sampleEnv, STONE, type Env } from './env';
import { skyMaterial, stoneMaterial, type Uniforms } from './materials';
import { stoneNoise } from './noise';
import type { Sculpture } from './sculpture';
import { mapTarget, type LightNow } from './shadow-map';

export interface Tier { dpr: number; taps: number; map: number; samples: number }
export const TIERS: readonly Tier[] = [
  { dpr: 1, taps: 7, map: 1024, samples: 2 },
  { dpr: 1.25, taps: 10, map: 1536, samples: 4 },
  { dpr: 2, taps: 14, map: 2048, samples: 4 },
];
export interface Slab { x: number; z: number; yaw: number; w: number; h: number; d: number; y?: number; up?: number }

/** Renderer, plaza, sky and the uniforms every material shares. Knows nothing about sections. */
export class Stage {
  readonly gl: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(32, 1, 0.1, 900);
  readonly env: Env = makeEnv();
  readonly sun = new Vector3(0, -0.5, -0.8);
  readonly u: Uniforms;
  readonly ground: Mesh;
  private slabs: Slab[] = [];
  private slabMeshes: Mesh[] = [];
  private lift: IUniform<number> = { value: 1 };
  private slots: (Sculpture | null)[] = [null, null];
  private drawn = ['', ''];
  private targets: WebGLRenderTarget[];

  constructor(canvas: HTMLCanvasElement, readonly tier: Tier, torch = true) {
    const context = canvas.getContext('webgl2', { alpha: false, stencil: false, antialias: true, powerPreference: 'high-performance' }); if (!context) throw new Error('WebGL2 is not available');
    this.gl = new WebGLRenderer({ canvas, context }); this.gl.debug.checkShaderErrors = import.meta.env.DEV; // asking for the log makes the page wait for the compiler
    this.gl.outputColorSpace = LinearSRGBColorSpace; // materials encode for display themselves
    this.targets = [0, 1].map(() => mapTarget(tier.map, tier.map, tier.samples));
    const v4 = () => new Vector4(), v3 = () => new Vector3();
    this.u = {
      uSun: { value: this.sun }, uSunCol: { value: this.env.sun }, uZenith: { value: this.env.zenith }, uHorizon: { value: this.env.horizon }, uGlow: { value: this.env.glow },
      uAmbient: { value: this.env.ambient }, uBounce: { value: this.env.bounce }, uEye: { value: this.camera.position }, uFog: { value: 0.01 }, uGlowSize: { value: 1 },
      uTorch: { value: new Vector4(0, 0, 0, 0) }, uTorchDir: { value: new Vector3(0, 0, -1) }, uNoise: { value: stoneNoise(Math.min(8, this.gl.capabilities.getMaxAnisotropy())) },
      uMap0: { value: null }, uMap1: { value: null }, uMapM: { value: [new Matrix4(), new Matrix4()] }, uMapInfo: { value: [v4(), v4()] }, uMapSize: { value: [v4(), v4()] },
      uBoxMin: { value: Array.from({ length: 6 }, v3) }, uBoxMax: { value: Array.from({ length: 6 }, v3) }, uBoxRot: { value: Array.from({ length: 6 }, v4) }, uBoxes: { value: 0 }, uTaps: { value: tier.taps },
    };
    const own = { uStone: { value: STONE }, uLift: this.lift, uSoft: { value: 1 }, uHalf: { value: new Vector2() } };
    const def = (slab: boolean) => { const m = stoneMaterial(this.u, own, slab); if (torch) m.defines.TORCH = 1; return m; };
    this.ground = new Mesh(new PlaneGeometry(1600, 1600, 1, 1).rotateX(-Math.PI / 2), def(false));
    this.ground.frustumCulled = false; this.ground.renderOrder = 2;
    this.slabMaterial = def(true);
    const sky = new Mesh(new IcosahedronGeometry(1, 2), skyMaterial(this.u)); sky.frustumCulled = false; sky.renderOrder = 3;
    this.scene.add(this.ground, sky);
  }
  readonly slabMaterial;

  addSlab(s: Slab): Mesh {
    const m = new Mesh(new BoxGeometry(s.w, s.h, s.d), this.slabMaterial);
    m.position.set(s.x, (s.y ?? 0) + s.h / 2, s.z); m.rotation.y = s.yaw; m.renderOrder = 1;
    this.scene.add(m); this.slabs.push(s); this.slabMeshes.push(m);
    return m;
  }
  /** A slab can stand part-way out of the ground; its shadow is traced from the same height. */
  raise(m: Mesh, up: number): void {
    const s = this.slabs[this.slabMeshes.indexOf(m)]!; if (s.up === up) return;
    s.up = up; m.visible = up > 0.002; m.scale.y = Math.max(up, 1e-3); m.position.y = (s.y ?? 0) + (s.h * up) / 2;
  }
  /** The slabs nearest the point of interest are the ones traced for shadows. */
  private pickBoxes(): void {
    const c = this.camera.position, far = (s: Slab) => (s.x - c.x) ** 2 + (s.z - c.z) ** 2;
    const near = this.slabs.filter((s, i) => this.slabMeshes[i]!.visible && far(s) < 3600).sort((a, b) => far(a) - far(b)).slice(0, 6);
    near.forEach((s, i) => {
      (this.u.uBoxMin!.value as Vector3[])[i]!.set(-s.w / 2, s.y ?? 0, -s.d / 2);
      (this.u.uBoxMax!.value as Vector3[])[i]!.set(s.w / 2, (s.y ?? 0) + s.h * (s.up ?? 1), s.d / 2);
      (this.u.uBoxRot!.value as Vector4[])[i]!.set(s.x, s.z, Math.cos(s.yaw), Math.sin(s.yaw));
    });
    this.u.uBoxes!.value = near.length;
  }
  /** Which sculptures' shadows are live this frame, and the light that throws them. */
  cast(light: LightNow, a: Sculpture | null, b: Sculpture | null = null): void {
    this.slots = [a, b];
    this.scene.updateMatrixWorld();
    const l = 'dir' in light ? light.dir : light.pos;
    this.slots.forEach((s, i) => {
      if (!s) return;
      // a sun that has stopped needs no new map: the held moment costs nothing
      const key = [s.group.id, l.x, l.y, l.z, ...s.pieces.map((p) => `${p.part.hidden ? 1 : 0},${p.part.assemble.value},${p.part.picture.value?.id},${p.part.world.elements.join()}`)].join();
      if (key !== this.drawn[i]) { this.drawn[i] = key; s.map.draw(this.targets[i]!, light); }
    });
  }
  setTime(hour: number, sun?: Vector3): void {
    if (sun) this.sun.copy(sun).normalize();
    sampleEnv(hour, this.env);
    this.u.uFog!.value = this.env.fog; this.lift.value = groundLift(this.sun);
  }
  resize(w: number, h: number, dpr: number): void {
    // resizing reallocates the drawing buffer, so only do it when something changed
    const c = this.gl.domElement, W = Math.floor(w * dpr), H = Math.floor(h * dpr);
    if (c.width !== W || c.height !== H || this.gl.getPixelRatio() !== dpr) { this.gl.setPixelRatio(dpr); this.gl.setSize(w, h, false); }
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }
  dispose(): void { for (const t of this.targets) t.dispose(); this.gl.dispose(); }
  render(): void {
    this.slots.forEach((s, i) => {
      const info = (this.u.uMapInfo!.value as Vector4[])[i]!;
      if (!s) { info.x = 0; return; }
      info.copy(s.map.info); (this.u.uMapM!.value as Matrix4[])[i]!.copy(s.map.matrix); (this.u.uMapSize!.value as Vector4[])[i]!.copy(s.map.size);
      this.u[`uMap${i}`]!.value = s.map.texture.value;
    });
    this.pickBoxes();
    this.gl.render(this.scene, this.camera);
  }
}
export const hex = (s: string): Color => new Color(s);
