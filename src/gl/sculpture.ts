import { BufferAttribute, BufferGeometry, DataTexture, Group, Matrix4, Mesh, Vector3, Vector4, type IUniform, type Texture, type WebGLRenderer } from 'three';
import { buildMesh, PAINTED, type Mesh as Tri, type ShardSet } from '../solver/solve';
import { shardMaterial, type Uniforms } from './materials';
import { ShadowMap, type Part } from './shadow-map';

export const geometry = (t: Tri): BufferGeometry => {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(t.position, 3));
  g.setAttribute('normal', new BufferAttribute(t.normal, 3));
  g.setAttribute('target', new BufferAttribute(t.target, 2));
  g.setAttribute('shard', new BufferAttribute(t.shard, 4));
  return g;
};
const white = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true;

export type Model = { solid: Tri; glass?: Tri | undefined };
export const modelOf = (sets: readonly ShardSet[]): Model => ({ solid: buildMesh(sets, (m) => m < PAINTED), glass: buildMesh(sets, (m) => m >= PAINTED) });

/** Hand the page back for a moment, so scrolling and clicks never wait on a sculpture being built. */
export const breathe = (ms = 8) => new Promise<void>((r) => setTimeout(r, ms));
/** The same mesh, built in short steps. */
export const modelSlowly = async (sets: readonly ShardSet[]): Promise<Model> => {
  const some = async (want: (m: number) => boolean) => { // a few dozen shards at a time, then joined
    const bits: Tri[] = []; for (const s of sets) for (let i = 0; i < s.plates.length; i += 60) { const t = buildMesh([{ ...s, plates: s.plates.slice(i, i + 60) }], want); if (t.count) bits.push(t); await breathe(0); }
    const join = (k: 'position' | 'normal' | 'target' | 'shard') => { const o = new Float32Array(bits.reduce((n, t) => n + t[k].length, 0)); let at = 0; for (const t of bits) { o.set(t[k], at); at += t[k].length; } return o; };
    return { position: join('position'), normal: join('normal'), target: join('target'), shard: join('shard'), count: bits.reduce((n, t) => n + t.count, 0) };
  };
  return { solid: await some((m) => m < PAINTED), glass: await some((m) => m >= PAINTED) };
};

/** A rigid piece: beauty meshes plus what the shadow map needs, sharing the same buffers. */
export class Piece {
  readonly group = new Group();
  readonly part: Part;
  readonly centre = new Vector3();
  readonly shards: number;
  readonly triangles: number;
  readonly meshes: Mesh[] = [];
  constructor(readonly model: Model, frame = new Vector4(0, 0, 1, 1), tight = false) {
    const ts = [model.solid, model.glass].filter((t): t is Tri => !!t && t.count > 0), pts: number[] = [];
    let rad = 0, shards = 0, x = NaN, y = NaN, z = NaN;
    for (const t of ts) for (let i = 0; i < t.count; i++) {
      const j = i * 4, a = t.position[i * 3]!, b = t.position[i * 3 + 1]!, c = t.position[i * 3 + 2]!, X = tight ? a : t.shard[j]!, Y = tight ? b : t.shard[j + 1]!, Z = tight ? c : t.shard[j + 2]!;
      const dx = a - X, dy = b - Y, dz = c - Z; rad = Math.max(rad, dx * dx + dy * dy + dz * dz);
      if (X !== x || Y !== y || Z !== z) { x = X; y = Y; z = Z; shards++; pts.push(X, Y, Z); } // a shard's corners sit together
    }
    rad = Math.sqrt(rad); this.shards = shards; this.triangles = ts.reduce((a, t) => a + t.count, 0) / 3;
    for (let i = 0; i < pts.length; i += 3) this.centre.add(new Vector3(pts[i], pts[i + 1], pts[i + 2]));
    this.centre.multiplyScalar(3 / Math.max(3, pts.length));
    this.part = {
      opaque: model.solid.count ? geometry(model.solid) : undefined, glass: model.glass?.count ? geometry(model.glass) : undefined,
      points: new Float32Array(pts), radius: rad + 0.01, world: this.group.matrixWorld as Matrix4, assemble: { value: 1 }, from: { value: new Vector3() }, picture: { value: white }, frame,
    };
  }
}

/** One or more pieces and the light map they throw together. */
export class Sculpture {
  readonly group = new Group();
  readonly map: ShadowMap;
  private self: IUniform<Texture | null>;
  constructor(gl: WebGLRenderer, shared: Uniforms, readonly pieces: Piece[], softness = 0.0047) {
    this.map = new ShadowMap(gl, pieces.map((p) => p.part)); this.map.info.w = softness; this.self = this.map.texture;
    for (const p of pieces) {
      const own = { uAssemble: p.part.assemble, uFrom: p.part.from, uPicture: p.part.picture, uFrame: { value: p.part.frame }, uSelf: this.self, uSelfInfo: { value: this.map.info }, uSelfM: { value: this.map.matrix } };
      for (const [g, isGlass] of [[p.part.opaque, false], [p.part.glass, true]] as const) if (g) {
        const m = new Mesh(g, shardMaterial(shared, own, isGlass)); m.frustumCulled = false; m.renderOrder = isGlass ? 4 : 0;
        p.group.add(m); p.meshes.push(m);
      }
      this.group.add(p.group);
    }
  }
  get piece(): Piece { return this.pieces[0]!; }
  dispose(): void {
    this.map.dispose();
    for (const p of this.pieces) for (const m of p.meshes) { m.geometry.dispose(); (m.material as { dispose(): void }).dispose(); }
    this.group.removeFromParent();
  }
}
/** One cloud, built without holding up the page. */
export const singleSlowly = async (gl: WebGLRenderer, shared: Uniforms, sets: readonly ShardSet[], frame?: readonly [number, number, number, number], softness?: number): Promise<Sculpture> => {
  const m = await modelSlowly(sets), p = new Piece(m, frame ? new Vector4(...frame) : undefined); await breathe(); return new Sculpture(gl, shared, [p], softness);
};
/** The usual case: one cloud. */
export const single = (gl: WebGLRenderer, shared: Uniforms, sets: readonly ShardSet[], frame?: readonly [number, number, number, number], softness?: number): Sculpture =>
  new Sculpture(gl, shared, [new Piece(modelOf(sets), frame ? new Vector4(...frame) : undefined)], softness);
