/** How each kind of sculpture on the site is composed. Pure: used by the build, the worker and the tests. */
import { EMBLEM } from './symbols';
import { dot, sub, sunDir, type V3 } from './math';
import { bounds, fit, map, rect, text, type Bounds, type GlyphSet, type Region } from './shapes';
import { ALUMINIUM, PAINTED, PLASTER, solve, TINTED, type Light, type Receiver, type ShardSet } from './solve';

export interface Solution { light: Light; rec: Receiver; target: Region[]; label: string }
export interface Solved { sets: ShardSet[]; solutions: Solution[]; frame?: [number, number, number, number] }

const mix = (alu: number) => (r: () => number) => (r() < alu ? ALUMINIUM : PLASTER);
/** Depth that keeps the cloud around `centre`, `spread` metres either way along the light. Weighted to the ends: that is what breaks the image up. */
const around = (rec: Receiver, dir: V3, centre: V3, spread: number) => (x: number, y: number, r: () => number): number => {
  const w: V3 = [rec.origin[0] + rec.u[0] * x + rec.v[0] * y, rec.origin[1] + rec.u[1] * x + rec.v[1] * y, rec.origin[2] + rec.u[2] * x + rec.v[2] * y];
  const s = r() < 0.5 ? -1 : 1;
  return dot(dir, sub(w, centre)) + s * spread * (0.12 + 0.88 * Math.pow(r(), 0.75));
};

export interface ProjectShape { title: string; symbol: Region[]; cover: { az: number; el: number }; name: { az: number; el: number }; centre: V3; frame: Bounds; titleWidth: number; spread: number; seed: number }
/** One cloud, two suns: the title from one, the symbol over a painted-glass picture from the other. */
export const projectSculpture = (o: ProjectShape, set: GlyphSet): Solved => {
  const rec: Receiver = { origin: [0, 0, 0], u: [1, 0, 0], v: [0, 1, 0] }, dc = sunDir(o.cover.az, o.cover.el), dn = sunDir(o.name.az, o.name.el);
  const f = o.frame, h = f.y1 - f.y0, cx = (f.x0 + f.x1) / 2, cy = (f.y0 + f.y1) / 2, s = h * EMBLEM;
  const symbol = fit(o.symbol, { x0: cx - s, x1: cx + s, y0: cy - s, y1: cy + s });
  const t = text(o.title, set, 0.01), k = Math.min(o.titleWidth / t.width, h * 0.62);
  const hit = -o.centre[2] / dn[2], tx = o.centre[0] + dn[0] * hit, ty = o.centre[1] + dn[1] * hit;
  const title = map(t.regions, (x, y) => [tx + (x - t.width / 2) * k, ty + (y - 0.5) * k]);
  const sets = [
    solve({ light: { dir: dc }, rec, regions: [rect(f.x0, f.y0, f.x1, f.y1)], cell: h / 9, depth: around(rec, dc, o.centre, o.spread), hideFrom: dn, tilt: 0.8, thick: () => 0, material: () => PAINTED, seed: o.seed }),
    solve({ light: { dir: dc }, rec, regions: symbol, cell: h / 11, depth: around(rec, dc, o.centre, o.spread * 1.35), hideFrom: dn, tilt: 0.8, thick: () => 0.003, material: mix(0.75), seed: o.seed + 1 }),
    solve({ light: { dir: dn }, rec, regions: title, cell: k * 0.3, depth: around(rec, dn, o.centre, Math.max(k * 1.9, o.spread * 0.8)), hideFrom: dc, tilt: 0.8, thick: () => 0.003, material: mix(0.35), seed: o.seed + 2 }),
  ];
  return { sets, frame: [f.x0, f.y0, f.x1 - f.x0, h], solutions: [{ light: { dir: dn }, rec, target: title, label: o.title }, { light: { dir: dc }, rec, target: symbol, label: `${o.title} symbol` }] };
};

export interface TorchWord { lines: string[]; box: Bounds; torch: V3; near: number; far: number; cell: number; seed: number; glass?: number }
/** A word on a wall (z = 0), thrown by a torch at a point. near/far: metres from the wall. */
export const torchWord = (o: TorchWord, set: GlyphSet): Solved => {
  const rec: Receiver = { origin: [0, 0, 0], u: [1, 0, 0], v: [0, 1, 0] }, light: Light = { pos: o.torch };
  const lines = o.lines.map((l) => text(l, set, 0.02)), step = 1.22;
  const all = lines.flatMap((l, i) => map(l.regions, (x, y) => [x - l.width / 2, y - i * step]));
  // a dash or a full stop on its own keeps the size it has in type, instead of filling the wall
  const ink = all.length ? bounds(all) : o.box, tall = o.box.y1 - o.box.y0, k = Math.min((o.box.x1 - o.box.x0) / Math.max(ink.x1 - ink.x0, 1e-6), tall / Math.max(ink.y1 - ink.y0, 1 + (lines.length - 1) * step)), mx = (o.box.x0 + o.box.x1) / 2, my = (o.box.y0 + o.box.y1) / 2, hw = ((ink.x1 - ink.x0) * k) / 2, hh = ((ink.y1 - ink.y0) * k) / 2;
  const target = all.length ? fit(all, { x0: mx - hw, x1: mx + hw, y0: my - hh, y1: my + hh }) : [], b = target.length ? bounds(target) : o.box, cap = (b.y1 - b.y0) / (1 + (lines.length - 1) * step);
  const cell = Math.max(o.cell, Math.min(cap * 0.19, o.cell * 2.2));
  // moving the torch slides a shard's shadow by z / (L - z), so depths are spread in that, not in metres, and weighted to the ends: no two neighbours stay together.
  // Plates stand steeply to the light for the same reason: a few degrees change how wide each one looks.
  const L = o.torch[2], slide = (z: number) => z / (L - z), s0 = slide(o.near), s1 = slide(o.far), E = 0.6;
  const depth = (_x: number, _y: number, r: () => number) => { const q = r(), t = q < 0.5 ? 0.5 * Math.pow(2 * q, 1 + E) : 1 - 0.5 * Math.pow(2 - 2 * q, 1 + E), v = s0 + (s1 - s0) * t; return (v * L) / (1 + v); };
  const base = { light, rec, regions: target, depth };
  const sets = target.length ? [solve({ ...base, cell, tilt: 1, thick: (r) => 0.01 + 0.018 * r(), material: mix(0.45), seed: o.seed })] : [];
  if (target.length && o.glass !== 0) { const g = solve({ ...base, cell: cell * 1.2, tilt: 0.6, thick: () => 0, material: () => TINTED, seed: o.seed + 1 }); g.plates = g.plates.filter((p) => (p.k * 97) % 1 < (o.glass ?? 0.18)); sets.push(g); }
  return { sets, solutions: [{ light, rec, target, label: o.lines.join(' ') }] };
};

/** A small object for the archive table: one symbol, thrown on the wall behind. */
export const smallObject = (symbol: Region[], o: { az: number; el: number; centre: V3; size: number; spread: number; seed: number }): Solved => {
  const rec: Receiver = { origin: [0, 0, 0], u: [1, 0, 0], v: [0, 1, 0] }, dir = sunDir(o.az, o.el), t = -o.centre[2] / dir[2], x = o.centre[0] + dir[0] * t, y = o.centre[1] + dir[1] * t, s = o.size / 2;
  const target = fit(symbol, { x0: x - s, x1: x + s, y0: y - s, y1: y + s });
  const sets = [solve({ light: { dir }, rec, regions: target, cell: o.size / 7, depth: around(rec, dir, o.centre, o.spread), tilt: 0.8, thick: (r) => 0.015 + 0.03 * r(), material: mix(0.4), seed: o.seed })];
  return { sets, solutions: [{ light: { dir }, rec, target, label: 'object' }] };
};
