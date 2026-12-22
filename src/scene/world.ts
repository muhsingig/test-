/** The plaza through one day. Turns scroll position into sun, sky, camera and which sculptures are alive. */
import { CubicBezierCurve3, Matrix4, TextureLoader, Vector3, Vector4, type Mesh, type Object3D, type Texture } from 'three';
import { projects } from '../content/site';
import { breathe, modelSlowly, Piece, Sculpture, single, singleSlowly } from '../gl/sculpture';
import type { LightNow } from '../gl/shadow-map';
import { Stage, TIERS } from '../gl/stage';
import { decode } from '../solver/codec';
import { sunDir } from '../solver/math';
import type { Mesh as Tri, ShardSet } from '../solver/solve';
import { featured, glassArt, tally } from '../ui/data';
import { hero } from './hero';
import { pierced, rod } from './solids';
import { TORCH_SOFT } from './spec-word';
import { OBJECT, pieceShape, suns, TORCH } from './spec';
import { clamp, damp, smooth, Track, type Key } from './track';

void CubicBezierCurve3;
/** cx cz A | camera xyz | look xyz | fov | sun az, el (0..180), hour | near station radius */
type Pose = { c: readonly [number, number]; A: number; p: readonly [number, number, number]; l: readonly [number, number, number]; fov: number };
type Sun = { az: number; el: number; hour: number };
const vec = (p: Pose, s: Sun): number[] => [...p.c, p.A, ...p.p, ...p.l, p.fov, s.az, s.el, s.hour];

export type SceneName = 'hero' | 'work' | 'noon' | 'stack' | 'about' | 'archive' | 'contact';
export interface Layout { vh: number; y: Record<SceneName, number>; h: Record<SceneName, number>; pieces: number[] }
interface Slot { name: SceneName; i: number; from: number; to: number; s: Sculpture | null }

const R = 46, STEP = 34, A0 = -8;
const ringA = (i: number) => A0 + STEP * (i + 1);
const LAST = ringA(featured.length - 1) + 15;
const NOON_AZ = LAST + 12;
/** Afternoon stations, each on open ground of its own. az = where the sun is (morning convention), so light travels az + 180. */
const PM = {
  stack: { c: [170, 40] as const, local: 62, az: NOON_AZ + 6, el: 34 },
  about: { c: [210, 190] as const, local: 0, az: NOON_AZ + 26, el: 33 },
  archive: { c: [80, 260] as const, local: OBJECT.az, az: NOON_AZ + 44, el: OBJECT.el },
  contact: { c: [-60, 230] as const, local: 0, az: NOON_AZ + 60, el: 1 },
};
const facing = (k: keyof typeof PM): number => PM[k].az + 180 - PM[k].local;
export const SCREEN = { z: 20, w: 4.2, h: 5.25, y: 1.75, rim: 0.28, cols: 60, rows: 75 };
const MARKS = { wide: [5, 4.05, 3, 1.85, 0.55], tall: [8.6, 6.6, 4.6, 2.6, 0.7] };
/** How much the object in hand grows, and how much room its neighbours give it. */
/** Where to stand at each project on a wide screen: x, height, distance as a share of the usual one, and where to look. */
const VIEWS: readonly (readonly [number, number, number, number, number])[] = [
  [-1.6, 0.6, 0.8, -2.0, 4.2], [4.4, 0.6, 0.92, -2.1, 4.4], [8.5, 1.5, 0.72, -1.6, 3.3], [0.9, 0.5, 0.76, -2.3, 3.9], [-11, 1.7, 0.72, -1.0, 3.3], [-1.4, 3, 0.8, -1.9, 3.3],
];
const PICKED = 2.3, TABLE = 1.7;
export const ROD = { x: -6.2, dz: 1.5, k: 0.62, w: 0.52 };

const station = (c: readonly [number, number], A: number, r: number): Matrix4 =>
  new Matrix4().makeTranslation(c[0], 0, c[1]).multiply(new Matrix4().makeRotationY((-A * Math.PI) / 180)).multiply(new Matrix4().makeTranslation(0, 0, -r));

export class World {
  readonly stage: Stage;
  portrait = false;
  private track!: Track;
  private slots: Slot[] = [];
  private layout!: Layout;
  private v: number[] = [];
  private bins = new Map<string, ShardSet[]>();
  private hero: { wide: Sculpture | null; tall: Sculpture | null } = { wide: null, tall: null };
  private pieces: (Sculpture | null)[] = featured.map(() => null);
  private rods: Sculpture; private screen: Sculpture | null = null; private table: Sculpture | null = null;
  phrase: { wide: Sculpture | null; tall: Sculpture | null } = { wide: null, tall: null };
  word: Sculpture | null = null;
  private frames = new Map<string, Matrix4>();
  private look = new Vector3(); private pos = new Vector3(); private tmp = new Vector3();
  private light = { dir: new Vector3(0, -1, 0) };
  private torch = { pos: new Vector3(...TORCH) };
  /** Visitor's push on the light, degrees; eases home when they let go. */
  readonly nudge = { x: 0, y: 0, tx: 0, ty: 0, held: false };
  readonly torchHand = { x: 0, y: 0, tx: 0, ty: 0, held: false };
  /** 0 = scroll drives the camera, 1 = the camera has flown into picture `into`. */
  readonly fly = { t: 0, into: 0 };
  private turns = projects.map((_, i) => ({ a: 28 + ((i * 47) % 50) * (i % 2 ? -1 : 1), t: 0, x: 0, tx: 0, s: 1, ts: 1, on: true }));
  selected = 0; private pan = 0;
  hourNow = 5.6; pastWork = false; solved = 0; active: SceneName = 'hero'; activePiece = 0; dirty = true;
  private slabs: { m: Mesh; k: string }[] = [];
  private readonly order = featured.map((p) => p.slug);
  private pictures = new Map<string, Texture>();

  constructor(private canvas: HTMLCanvasElement, tier: number) {
    this.stage = new Stage(canvas, TIERS[tier]!);
    const { stage } = this;
    featured.forEach((p, i) => { const m = station([0, 0], ringA(i), R); this.frames.set(p.slug, m); this.slab(p.slug, 0, -0.3, 17, 5.4, 0.6); });
    this.frames.set('hero', station([0, 0], this.heroA(), 0));
    this.slab('hero', 17, -19, 0.3, 3.6, 0.3); // about two people tall: gives the plaza its scale
    for (const k of ['stack', 'about', 'archive', 'contact'] as const) this.frames.set(k, station(PM[k].c, facing(k), 0));
    this.frames.set('noon', station([-90, 90], NOON_AZ + 7, 0));
    this.slab('noon', 0, 0, 0.16, 6, 0.16);
    this.slab('about', 0, -0.3, 13, 6.6, 0.6);
    const ar = 'archive'; this.slab(ar, 0, -0.3, 27, 7.2, 0.6); this.slab(ar, 0, OBJECT.z, 19, 1.07, TABLE); // one long block of stone: the low sun lights its face, not its top
    this.slab('contact', 0, -0.3, 18, 7.4, 0.6);
    this.rods = new Sculpture(stage.gl, stage.u, tally.map((t, i) => { const p = new Piece({ solid: rod(t.used.length * ROD.k, ROD.w, 0.5) }, undefined, true); p.group.position.set(ROD.x, 0, this.rodZ(i)); return p; }), 0.0035);
    this.place(this.rods, 'stack');
  }
  private heroA(): number { return hero.facing?.(ringA(0) - 15) ?? ringA(0) - 40; }
  rodZ(i: number): number { return (i - (tally.length - 1) / 2) * ROD.dz; }
  private slab(k: string, x: number, z: number, w: number, h: number, d: number, y = 0): void {
    const m = this.frames.get(k)!, p = this.tmp.set(x, 0, z).applyMatrix4(m), yaw = Math.atan2(m.elements[8]!, m.elements[0]!);
    this.slabs.push({ k, m: this.stage.addSlab({ x: p.x, z: p.z, yaw, w, h, d, y }) });
  }
  private place(s: Sculpture, k: string): void { s.group.matrixAutoUpdate = false; s.group.matrix.copy(this.frames.get(k)!); s.group.visible = false; this.stage.scene.add(s.group); this.dirty = true; }

  // ── loading ──
  private async bin(id: string): Promise<ShardSet[]> {
    const had = this.bins.get(id); if (had) return had;
    const r = await fetch(`/data/${id}.bin`); if (!r.ok) throw new Error(`${id}: ${r.status}`);
    const s = decode(await r.arrayBuffer()); this.bins.set(id, s); return s;
  }
  private heroes: Partial<Record<'tall' | 'wide', Promise<void>>> = {};
  private heroFor(tall: boolean): Promise<void> { return (this.heroes[tall ? 'tall' : 'wide'] ??= this.loadHero(tall)); }
  private async loadHero(tall: boolean): Promise<void> {
    const k = tall ? 'tall' : 'wide';
    const s = await singleSlowly(this.stage.gl, this.stage.u, await this.bin(`name-${k}`), undefined, hero.softness); this.hero[k] = s; this.place(s, 'hero'); this.wire();
  }
  private async pieceFor(i: number): Promise<void> {
    if (this.pieces[i]) return;
    const p = featured[i]!, g = pieceShape(i).frame, [sets, tex] = await Promise.all([this.bin(`work-${p.slug}`), this.picture(glassArt(p.slug))]);
    const s = await singleSlowly(this.stage.gl, this.stage.u, sets, [g.x0, g.y0, g.x1 - g.x0, g.y1 - g.y0]); if (tex) s.piece.part.picture.value = tex;
    this.pieces[i] = s; this.place(s, p.slug); this.wire();
  }
  private picture(url: string): Promise<Texture | null> {
    return new Promise((ok) => { const had = this.pictures.get(url); if (had) return ok(had); new TextureLoader().load(url, (t) => { t.colorSpace = 'srgb'; t.anisotropy = 4; this.pictures.set(url, t); ok(t); }, undefined, () => ok(null)); });
  }
  /** What the first screen needs; `done` reports real progress 0..1. */
  async first(done: (k: number) => void): Promise<void> {
    let n = 0; const step = () => done(++n / 3);
    await this.heroFor(this.portrait).then(step); const h = this.hero[this.portrait ? 'tall' : 'wide']!; h.group.visible = true;
    await Promise.all([this.stage.gl.compileAsync(this.stage.scene, this.stage.camera), h.map.ready()]).then(step); this.render(0); step();
  }
  /** Everything else, in the order it will be met, one at a time so scrolling stays smooth. */
  async rest(): Promise<void> {
    for (let i = 0; i < featured.length; i++) { await this.pieceFor(i); await breathe(24); }
    const grid = new Uint8Array(await (await fetch('/data/portrait.bin')).arrayBuffer());
    this.screen = new Sculpture(this.stage.gl, this.stage.u, [new Piece({ solid: await pierced(grid, SCREEN.cols, SCREEN.rows, SCREEN.w, SCREEN.h, SCREEN.y, SCREEN.rim, 1.4, breathe) }, undefined, false)], 0.0026);
    { const p = this.screen.piece.part, w = SCREEN.w / 2 + SCREEN.rim, t = SCREEN.y + SCREEN.h + SCREEN.rim; p.points = new Float32Array([-w, 0, 0, w, 0, 0, w, t, 0, -w, t, 0]); p.radius = 0.06; }
    this.screen.piece.group.position.z = SCREEN.z; this.place(this.screen, 'about'); this.wire(); await breathe(24);
    const parts: Piece[] = [];
    for (const p of projects) {
      const m = await modelSlowly(await this.bin(`object-${p.slug}`)); for (const t of [m.solid, m.glass]) if (t) recentre(t, OBJECT.y, OBJECT.z);
      parts.push(new Piece(m)); await breathe(24);
    }
    this.table = new Sculpture(this.stage.gl, this.stage.u, parts, 0.0035); this.place(this.table, 'archive'); this.wire(); await breathe(24);
    const P = this.portrait; await this.phraseFor(P); await this.heroFor(!P); await this.phraseFor(!P); // P is fixed here: the window may turn while these load
  }
  private async phraseFor(tall: boolean): Promise<void> {
    const k = tall ? 'tall' : 'wide'; if (this.phrase[k]) return;
    const s = await singleSlowly(this.stage.gl, this.stage.u, await this.bin(`phrase-${k}`), undefined, TORCH_SOFT); this.phrase[k] = s; this.place(s, 'contact'); this.wire();
  }
  setWord(sets: ShardSet[] | null): void {
    this.word?.dispose(); this.word = null;
    if (sets) { const s = single(this.stage.gl, this.stage.u, sets, undefined, TORCH_SOFT); s.piece.part.assemble.value = 0; s.piece.part.from.value.set(0, 3, 3); this.word = s; this.place(s, 'contact'); }
    this.wire();
  }

  // ── the day, laid along the page ──
  setLayout(l: Layout): void {
    this.layout = l; const { vh, y, h } = l, k: Key[] = [], P = this.portrait, put = (at: number, p: Pose, s: Sun) => k.push({ y: at, v: vec(p, s) });
    const HA = this.heroA(), cam = { fov: 0, position: new Vector3() }, look = new Vector3();
    const at0 = hero.startsAt ?? 0.42, span = h.hero - vh * 0.55; // the day opens by itself; scrolling takes over from there
    for (let i = 0; i <= 12; i++) {
      const p = i / 12, s = hero.sun(p, P), az = (Math.atan2(s.dir[0], -s.dir[2]) * 180) / Math.PI;
      hero.camera(p, P, cam as never, look);
      k.push({ y: ((p - at0) / (1 - at0)) * span, v: [0, 0, HA, ...cam.position.toArray(), ...look.toArray(), cam.fov, HA + near(az, hero.centreAz ?? 0), (-Math.asin(s.dir[1]) * 180) / Math.PI, s.hour] });
    }
    const fitZ = (w: number, hh: number, fov: number) => { const t = Math.tan((fov * Math.PI) / 360), a = this.stage.camera.aspect; return Math.max(w / 2 / (t * a), hh / 2 / t); };
    l.pieces.forEach((t, i) => {
      const g = pieceShape(i), s = suns(i), A = ringA(i), c = [0, 0] as const, fx = (g.frame.x0 + g.frame.x1) / 2, hour = (q: number) => 9 + ((i + q) / featured.length) * 2.3;
      const fov = P ? 46 : 32, near = P ? fitZ(7.4, 12, fov) : fitZ(17, 10.4, fov), wide = near * 1.12;
      const at = (x: number, yy: number, z: number, lx: number, ly: number): Pose => ({ c, A, p: [x, yy, z - R], l: [lx, ly, -R], fov });
      const nameAt = P ? at(g.titleX, 2.4, wide, g.titleX, 2.2) : at(-2.6, 2.3, wide, -1.9, 4.55), picAt = P ? at(fx, 2.4, near, fx, 1.9) : at(-1.0, 2.2, near, -1.5, 4.45);
      // Six walls, six places to stand: square on and near, low from the right, raking along the wall, from the ground, from the far end, close.
      const view = (o: Pose, look: number): Pose => {
        if (P) return o;
        const [dx, y, k, lx, ly] = VIEWS[i % VIEWS.length]!;
        return { ...o, p: [dx + look, y, near * k - R], l: [lx + look, ly, -R], fov };
      };
      const S = (q: 'name' | 'cover', d: number, u: number): Sun => ({ az: A + s[q].az + d, el: s[q].el, hour: hour(u) });
      const name = view(nameAt, -0.6), pic = view(picAt, 0.6);
      put(t - vh * 0.22, name, S('name', -0.25, 0.1)); put(t + vh * 0.34, { ...name, p: [name.p[0] + 0.3, name.p[1], name.p[2] - 0.4] }, S('name', 0.25, 0.3));
      put(t + vh * 0.78, pic, S('cover', -0.25, 0.6)); put(t + vh * 1.42, { ...pic, p: [pic.p[0] + 0.4, pic.p[1], pic.p[2] - 0.6] }, S('cover', 0.25, 0.9));
    });
    { const m = this.frames.get('noon')!, c: [number, number] = [m.elements[12]!, m.elements[14]!], A = NOON_AZ + 7, off = P ? 0 : 0.63 * this.stage.camera.aspect, at = (q: number): Pose => ({ c, A, p: [off, 3.4 + q, (P ? 26 : 22) + q * 2], l: [off, P ? 4.6 : 3.4, 0], fov: P ? 40 : 34 });
      put(y.noon - vh * 0.05, at(0), { az: NOON_AZ, el: 90, hour: 12 }); put(y.noon + h.noon - vh * 1.05, at(0.6), { az: NOON_AZ + 0.01, el: 90, hour: 12.02 }); }
    { const { c, az, el } = PM.stack, A = facing('stack'), n = (tally.length - 1) / 2 * ROD.dz, fov = P ? 44 : 36, z = fitZ(13.5, 23, fov) * 0.88;
      // on a wide screen from the side, so every rod stands clear of the next and its shadow runs out like a bar
      const far = Math.max(1, 1.6 / this.stage.camera.aspect), at = (q: number): Pose => P ? { c, A, p: [-2.7, z, z * 0.8 + q], l: [-2.7, 0, 1.6], fov } : { c, A, p: [-1.9 + (16.6 - q) * far, 1.6 + 21.4 * far, 1.6 + (17.6 - q) * far], l: [-1.9, 1.6, 1.6], fov };
      put(y.stack - vh * 0.38, at(0), { az: az - 0.3, el: 180 - el, hour: 15 }); put(y.about - vh * 0.48, at(0.5), { az: az + 0.3, el: 180.2 - el, hour: 15.3 }); void n; }
    { const { c, az, el } = PM.about, A = facing('about'), H = h.about - vh;
      const s = (e: number, hour: number): Sun => ({ az, el: 180 - e, hour });
      const a: Pose = P ? { c, A, p: [15, 9, 34], l: [0.6, -2.6, 14], fov: 46 } : { c, A, p: [19, 6.4, 33], l: [-3.6, 2.4, 9.5], fov: 34 };
      const b: Pose = P ? { c, A, p: [5.5, 3.6, 17.5], l: [0, 0.9, 0], fov: 44 } : { c, A, p: [6.2, 3.1, 15.5], l: [-3.4, 2.7, 0], fov: 34 };
      put(y.about - vh * 0.12, a, s(el, 17)); put(y.about + H * 0.42, { ...a, p: [a.p[0] - 2, a.p[1] - 0.6, a.p[2] - 4] }, s(20.4, 17.5)); put(y.about + H * 0.72, b, s(5.25, 18.1)); put(y.about + H, { ...b, p: [b.p[0] - 0.4, b.p[1], b.p[2] - 0.5] }, s(5.15, 18.2)); put(y.archive - vh * 0.5, { ...b, p: [b.p[0] - 0.6, b.p[1], b.p[2] - 0.6] }, s(5.1, 18.25)); }
    { const { c, az, el } = PM.archive, A = facing('archive'), fov = P ? 40 : 30, z = P ? fitZ(4.4, 7.4, fov) + 2 : fitZ(17.4, 7.2, fov) + 1.6;
      const at = (q: number): Pose => ({ c, A, p: [0, P ? 7.6 : 8.6, z - q], l: [0, P ? 0.75 : -0.7, 1], fov });
      put(y.archive - vh * 0.1, at(0), { az: az - 0.2, el: 180 - el, hour: 18.6 }); put(y.contact - vh * 0.44, at(0.3), { az: az + 0.2, el: 180 - el, hour: 18.72 }); }
    { const { c, az, el } = PM.contact, A = facing('contact'), fov = P ? 46 : 34, z = P ? fitZ(6.6, 11, fov) : fitZ(19.6, 9.6, fov);
      const at = (q: number): Pose => ({ c, A, p: [P ? 0 : -2.5, P ? 7.4 : 8.6, z - q], l: [P ? 0 : -2.5, P ? 1.7 : 3.25, 0], fov });
      put(y.contact - vh * 0.06, at(0), { az, el: 180 - el, hour: 20 }); put(y.contact + Math.max(1, h.contact - vh * 1.0) + vh * 0.5, at(0.4), { az: az + 0.1, el: 180 - el, hour: 20 }); }
    this.track = new Track(k); this.wire(); this.dirty = true;
  }
  /** Which sculptures cast between which scroll positions. */
  private wire(): void {
    if (!this.layout) return; const { y, h, vh, pieces } = this.layout, P = this.portrait;
    const last = pieces[pieces.length - 1]! + vh * 1.9;
    this.slots = [
      { name: 'hero', i: 0, from: -1e9, to: pieces[0]! - vh * 0.55, s: this.hero[P ? 'tall' : 'wide'] },
      ...pieces.map((t, i): Slot => ({ name: 'work', i, from: i ? t - vh * 1.0 : t - vh * 1.4, to: i < pieces.length - 1 ? pieces[i + 1]! - vh * 0.4 : last, s: this.pieces[i]! })),
      { name: 'noon', i: 0, from: last, to: y.stack - vh * 0.85, s: null },
      { name: 'stack', i: 0, from: y.stack - vh * 0.85, to: y.about - vh * 0.26, s: this.rods },
      { name: 'about', i: 0, from: y.about - vh * 0.44, to: y.archive - vh * 0.26, s: this.screen },
      { name: 'archive', i: 0, from: y.archive - vh * 0.44, to: y.contact - vh * 0.22, s: this.table },
      { name: 'contact', i: 0, from: y.contact - vh * 0.38, to: 1e9, s: this.word ?? this.phrase[P ? 'tall' : 'wide'] },
    ];
    for (const s of [this.hero.wide, this.hero.tall, ...this.pieces, this.rods, this.screen, this.table, this.phrase.wide, this.phrase.tall, this.word]) if (s) s.group.visible = false;
    void h; this.dirty = true;
  }
  /** Scroll positions at which each section is solved, for reduced motion and for tests. */
  stops(): { y: number; name: SceneName; i: number }[] {
    const { y, h, vh, pieces } = this.layout;
    void h; return [{ y: 0, name: 'hero', i: 0 }, ...pieces.flatMap((t, i) => [{ y: t + vh * 0.05, name: 'work' as const, i }, { y: t + vh * 1.05, name: 'work' as const, i }]), { y: y.noon + vh * 0.2, name: 'noon', i: 0 }, { y: y.stack + vh * 0.2, name: 'stack', i: 0 }, { y: y.about + (h.about - vh) * 0.9, name: 'about', i: 0 }, { y: y.archive + vh * 0.2, name: 'archive', i: 0 }, { y: y.contact + (this.portrait ? 0 : vh * 0.3), name: 'contact', i: 0 }];
  }

  resize(w: number, h: number, dpr: number): void {
    const was = this.portrait; this.portrait = w / h < 0.9; if (this.portrait !== was) void this.heroFor(this.portrait); // the name for the new shape comes first, ahead of the queue
    this.stage.resize(w, h, dpr); this.dirty = true; }

  /** Advance things that move on their own. Returns true while anything is still moving. */
  tick(dt: number, still: boolean): boolean {
    let on = this.dirty; const go = (o: Record<string, unknown>, a: string, b: string, k: number) => { const n = still ? (o[b] as number) : damp(o[a] as number, o[b] as number, k, dt); if (Math.abs(n - (o[a] as number)) > 1e-4) on = true; o[a] = n; };
    const N = this.nudge as never as Record<string, unknown>, T = this.torchHand as never as Record<string, unknown>;
    if (!this.nudge.held) this.nudge.tx = this.nudge.ty = 0; if (!this.torchHand.held) this.torchHand.tx = this.torchHand.ty = 0;
    go(N, 'x', 'tx', this.nudge.held ? 9 : 2.2); go(N, 'y', 'ty', this.nudge.held ? 9 : 2.2); go(T, 'x', 'tx', this.torchHand.held ? 8 : 1.8); go(T, 'y', 'ty', this.torchHand.held ? 8 : 1.8);
    if (this.active === 'archive') {
      const want = this.portrait ? this.turns[this.selected]!.tx : 0; const n = still ? want : damp(this.pan, want, 4, dt); if (Math.abs(n - this.pan) > 1e-3) on = true; this.pan = n;
      this.turns.forEach((t) => { go(t as never, 'a', 't', 4); go(t as never, 'x', 'tx', 4); go(t as never, 's', 'ts', 4); });
    }
    if (this.word && this.word.piece.part.assemble.value < 1) { this.word.piece.part.assemble.value = still ? 1 : Math.min(1, this.word.piece.part.assemble.value + dt / 2.4); on = true; }
    this.dirty = false; return on;
  }
  /** The chosen rod turns to aluminium; the others stay plaster. */
  pickRod(i: number): void { this.rods.pieces.forEach((p, k) => { const a = p.part.opaque!.getAttribute('shard'); for (let q = 0; q < a.count; q++) a.setW(q, k === i ? 1.6 : 0.5); a.needsUpdate = true; }); this.dirty = true; }
  /** Archive objects: which are on the table, and which one is chosen. */
  arrange(show: readonly boolean[], selected: number): void {
    const PICK = this.portrait ? 1.65 : PICKED, n = show.filter(Boolean).length, room = PICK - 1, gap = Math.min(1.9, 15.6 / Math.max(1, n + room)); let k = 0; this.selected = selected; const at = show.slice(0, selected).filter(Boolean).length;
    this.turns.forEach((t, i) => { t.on = show[i]!; if (t.on) { t.tx = (k - (n - 1) / 2 + (k > at ? room / 2 : k < at ? -room / 2 : 0)) * gap; k++; } t.ts = i === selected ? PICK : 1; t.t = i === selected ? 0 : 24 + ((i * 37) % 40) * (i % 2 ? -1 : 1) + (i % 2 ? -44 : 0); });
    if (this.active !== 'archive') this.turns.forEach((t) => { t.x = t.tx; t.s = t.ts; }), this.pan = this.portrait ? this.turns[selected]!.tx : 0; // out of sight, things are simply where they belong
    this.dirty = true;
  }
  turn(i: number, deg: number): void { this.turns[i]!.t = deg; this.dirty = true; }
  turnOf(i: number): number { return this.turns[i]!.t; }

  /** How far before the top of the page the opening move starts, in pixels. */
  get overture(): number { const a = hero.startsAt ?? 0.42; return (a / (1 - a)) * (this.layout.h.hero - this.layout.vh * 0.55); }

  render(scroll: number): void {
    const { stage } = this, cam = stage.camera, v = this.track.at(scroll, this.v);
    // sun
    const hour = v[12]!; this.hourNow = hour;
    const el = v[11]! + (v[11]! > 90 ? -1 : 1) * this.nudge.y, d = sunDir(v[10]! + this.nudge.x, el); this.light.dir.set(...d);
    stage.setTime(hour, this.light.dir);
    this.pastWork = scroll > this.layout.pieces[this.layout.pieces.length - 1]! + this.layout.vh * 1.3; // the services text is on its way in
    // which sculptures
    const live = this.slots.filter((s) => scroll >= s.from && scroll < s.to).slice(-2);
    for (const s of this.slots) if (s.s) s.s.group.visible = live.includes(s);
    if (!live.length) live.push(this.slots[0]!);
    // an empty plaza stays empty: a later station's wall only stands once the day is on its way there
    const { y, h } = this.layout, seen: Record<string, boolean> = { noon: !this.portrait && scroll > y.noon - this.layout.vh && scroll < y.stack, about: scroll > y.stack + h.stack * 0.4 && scroll < y.archive, archive: scroll > y.about + h.about * 0.5 && scroll < y.contact + this.layout.vh * 0.3, contact: scroll > y.archive + h.archive * 0.5 };
    const vh = this.layout.vh, first = this.layout.pieces[0]!;
    // the plaza starts empty; the project walls rise from it as the sun leaves the name
    for (const b of this.slabs) {
      const ring = seen[b.k] === undefined && b.k !== 'hero', on = seen[b.k] ?? scroll < y.noon + vh * 0.3;
      if (ring) { const n = this.order.indexOf(b.k); stage.raise(b.m, on ? smooth(first - vh * (1.75 - n * 0.08), first - vh * (0.75 - n * 0.08), scroll) : 0); }
      // the noon rod waits until its text has stopped moving, so it never crosses the words
      else if (b.k === 'noon') stage.raise(b.m, on ? smooth(y.noon - vh * 0.06, y.noon + vh * 0.16, scroll) * (1 - smooth(y.noon + h.noon - vh * 1.14, y.noon + h.noon - vh * 1.0, scroll)) : 0);
      else b.m.visible = on;
    }
    const top = live.length > 1 ? (scroll > (live[1]!.from + live[0]!.to) / 2 ? live[1]! : live[0]!) : live[0]!; this.active = top.name; this.activePiece = top.i;
    // camera, on an arc about its ring
    const th = (-v[2]! * Math.PI) / 180, c = Math.cos(th), s = Math.sin(th), put = (o: Vector3, x: number, y: number, z: number) => o.set(v[0]! + c * x + s * z, y, v[1]! - s * x + c * z);
    const pan = this.active === 'archive' || live.some((q) => q.name === 'archive') ? this.pan : 0;
    put(this.pos, v[3]! + pan, v[4]!, v[5]!); put(this.look, v[6]! + pan, v[7]!, v[8]!); let fov = v[9]!;
    if (this.fly.t > 0) {
      const p = featured[this.fly.into]!, g = pieceShape(this.fly.into).frame, m = this.frames.get(p.slug)!, W = g.x1 - g.x0, H = g.y1 - g.y0, r = this.canvas, top = 60 / r.clientHeight, box = Math.min(0.76, innerWidth <= 820 || this.portrait ? cam.aspect : (cam.aspect * H) / W), px = Math.max(cam.aspect / W, box / H), dz = 1.6, cy = (g.y0 + g.y1) / 2 - (0.5 - top - box / 2) / px, cx = (g.x0 + g.x1) / 2, t = this.fly.t;
      const a = this.tmp.set(cx, cy, dz).applyMatrix4(m).clone(), b = this.tmp.set(cx, cy, 0).applyMatrix4(m).clone();
      this.pos.lerp(a, t); this.look.lerp(b, Math.min(1, t * 1.25)); const f = (2 * Math.atan(0.5 / px / dz) * 180) / Math.PI; fov += (f - fov) * Math.pow(t, 3);
    }
    cam.position.copy(this.pos); cam.fov = fov; cam.near = this.fly.t > 0.4 ? 0.05 : 0.3; cam.updateProjectionMatrix(); cam.lookAt(this.look); cam.updateMatrixWorld();
    // light: the sun, or at night the torch
    const night = smooth(19.3, 19.9, hour), T = stage.u.uTorch!.value as Vector4;
    let light: LightNow = this.light;
    if (night > 0) {
      const l = this.layout, arrive = 1 - smooth(l.y.contact - l.vh * 0.3, l.y.contact - l.vh * 0.02, scroll);
      const m = this.frames.get('contact')!, h = this.torchHand; this.torch.pos.set(TORCH[0] + h.x * 4.5 - arrive * 5, TORCH[1] + 0.2 + h.y * 2.2 - 0.2, TORCH[2]).applyMatrix4(m);
      T.set(this.torch.pos.x, this.torch.pos.y, this.torch.pos.z, 2.6 * night);
      (stage.u.uTorchDir!.value as Vector3).copy(this.tmp.set(h.x * 1.2, 4.0, 0).applyMatrix4(m)).sub(this.torch.pos).normalize();
      this.stage.setTime(hour, this.tmp.set(0.05, -1, 0.05)); light = this.torch;
    } else T.w = 0;
    if (this.table && live.some((q) => q.name === 'archive')) this.table.pieces.forEach((p, i) => { const t = this.turns[i]!; p.group.visible = t.on; p.part.hidden = !t.on; p.group.position.set(t.x, OBJECT.y + (t.s - 1) * 0.56, OBJECT.z); p.group.scale.setScalar(t.s); p.group.rotation.y = (t.a * Math.PI) / 180; });
    this.solved = this.nudge.x || this.nudge.y ? Math.max(0, 1 - Math.hypot(this.nudge.x, this.nudge.y) / 4) : 1;
    const A = live[0]?.s ?? null, B = live[1]?.s ?? null, odd = (live[0]?.i ?? 0) % 2 === 1 && live[0]?.name === 'work';
    if (odd) stage.cast(light, B, A); else stage.cast(light, A, B);
    stage.render();
  }

  /** Where a point of a station lands on screen, in CSS pixels. */
  project(k: string, x: number, y: number, z: number): { x: number; y: number; on: boolean } {
    return this.screenOf(this.tmp.set(x, y, z).applyMatrix4(this.frames.get(k)!));
  }
  private screenOf(at: Vector3): { x: number; y: number; on: boolean } {
    const p = at.project(this.stage.camera), r = this.canvas;
    return { x: (p.x * 0.5 + 0.5) * r.clientWidth, y: (0.5 - p.y * 0.5) * r.clientHeight, on: p.z < 1 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1 };
  }
  /** Just past the end of a rod's shadow, wherever the sun has put it. */
  tipAt(i: number): { x: number; y: number; on: boolean } {
    const h = tally[i]!.used.length * ROD.k, d = this.light.dir, p = this.tmp.set(ROD.x, 0, this.rodZ(i)).applyMatrix4(this.frames.get('stack')!), k = h / Math.max(0.05, -d.y) + 0.55 / Math.hypot(d.x, d.z), x = p.x + d.x * k, z = p.z + d.z * k;
    return this.screenOf(this.tmp.set(x, 0, z));
  }
  private markZ(i: number): number { const m = MARKS[this.portrait ? 'tall' : 'wide']; return m[i % m.length]!; }
  markAt(i: number): { x: number; y: number; on: boolean } { return this.project('about', SCREEN.w / 2 + SCREEN.rim + 0.5, 0, this.markZ(i)); }
  /** Has the screen's shadow reached milestone i? */
  reached(i: number): boolean { const el = Math.PI - (this.v[11]! * Math.PI) / 180; return SCREEN.z - (SCREEN.y + SCREEN.h + SCREEN.rim) / Math.tan(Math.max(0.01, el)) <= this.markZ(i); }
  objectAt(i: number): { x: number; y: number; on: boolean } { const t = this.turns[i]!; return this.project('archive', t.x, 0.8, OBJECT.z + TABLE / 2); }
  objectOn(i: number): boolean { return this.turns[i]!.on; }
  shardCount(): number { return [...this.bins.values()].flat().reduce((n, s) => n + s.plates.length, 0); }
  dispose(): void { this.stage.dispose(); }
}
const near = (a: number, c: number): number => { let v = a - c; while (v > 180) v -= 360; while (v < -180) v += 360; return v + c; };
const recentre = (t: Tri, y: number, z: number): void => { for (let i = 0; i < t.count; i++) { t.position[i * 3 + 1]! -= y; t.position[i * 3 + 2]! -= z; t.shard[i * 4 + 1]! -= y; t.shard[i * 4 + 2]! -= z; } };
export type { Object3D };
void clamp;
