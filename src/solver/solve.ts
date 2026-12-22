import earcut from 'earcut';
import { add, cross, dot, len, mul, norm, rng, sub, type V3 } from './math';
import { area, bounds, type Region } from './shapes';

/** A light is either the sun (parallel, `dir` = direction of travel) or a torch at a point. */
export type Light = { dir: V3 } | { pos: V3 };
/** The plane a shadow lands on. Target (x,y) sits at origin + x·u + y·v. */
export interface Receiver { origin: V3; u: V3; v: V3 }

export const PLASTER = 0, ALUMINIUM = 1, PAINTED = 2, TINTED = 3;
/** Convex fragment: p = flat xy, e = 1 where the edge i→i+1 is a real side of the shard. */
export interface Piece { p: number[]; e: number[] }
export interface Plate {
  /** Any point of the plate's plane, and the plane's normal. */
  x0: V3; n: V3;
  /** Thickness along the ray, metres. 0 = sheet. */
  t: number;
  m: number;
  /** Per-shard random 0..1: tint, finish, stagger. */
  k: number;
  pieces: Piece[];
}
export interface ShardSet { light: Light; rec: Receiver; plates: Plate[] }

export interface SolveOptions {
  light: Light;
  rec: Receiver;
  regions: readonly Region[];
  /** Mean shard size in target metres. */
  cell: number;
  /** Where along the ray a shard goes. Sun: metres back towards the light. Torch: metres from the receiver. */
  depth: (x: number, y: number, r: () => number) => number;
  /** 0..1, how far plates may turn away from facing the light. */
  tilt?: number;
  /** Direction of another light that must not see these plates: they are turned edge-on to it. */
  hideFrom?: V3;
  thick?: (r: () => number) => number;
  material?: (r: () => number) => number;
  seed: number;
}

export const at = (r: Receiver, x: number, y: number): V3 => add(r.origin, add(mul(r.u, x), mul(r.v, y)));
export const rayTo = (l: Light, w: V3): V3 => ('dir' in l ? l.dir : norm(sub(w, l.pos)));

/** Where the ray that lands on w crosses the plate's plane. */
export const lift = (l: Light, w: V3, x0: V3, n: V3): V3 => {
  const d = rayTo(l, w);
  return add(w, mul(d, dot(n, sub(x0, w)) / dot(n, d)));
};

const clip = (p: Piece, a: number, b: number, c: number): Piece | null => {
  // keep a·x + b·y <= c
  const q: Piece = { p: [], e: [] }, n = p.e.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, x = p.p[2 * i]!, y = p.p[2 * i + 1]!, X = p.p[2 * j]!, Y = p.p[2 * j + 1]!;
    const d = a * x + b * y - c, D = a * X + b * Y - c;
    if (d <= 0) { q.p.push(x, y); q.e.push(D <= 0 || d < 0 ? p.e[i]! : 1); }
    if (d < 0 !== D < 0 && d !== D && d !== 0 && D !== 0) {
      const t = d / (d - D);
      q.p.push(x + (X - x) * t, y + (Y - y) * t);
      q.e.push(d < 0 ? 1 : p.e[i]!);
    }
  }
  return q.e.length >= 3 ? q : null;
};

/** Split regions into shards, then place each one somewhere along its own ray of light. */
export const solve = (o: SolveOptions): ShardSet => {
  const r = rng(o.seed), plates: Plate[] = [], EPS = o.cell * 0.012;
  for (const reg of o.regions) {
    const flat = [...reg.o], holes: number[] = [];
    for (const h of reg.h) { holes.push(flat.length / 2); flat.push(...h); }
    const ringOf = (i: number) => { let k = 0; while (k < holes.length && i >= holes[k]!) k++; return k; };
    const start = [0, ...holes], size = [reg.o.length / 2, ...reg.h.map((h) => h.length / 2)];
    const isSide = (i: number, j: number) => {
      const k = ringOf(i);
      if (k !== ringOf(j)) return false;
      const d = Math.abs(i - j);
      return d === 1 || (d === size[k]! - 1 && Math.min(i, j) === start[k]);
    };
    const idx = earcut(flat, holes.length ? holes : undefined, 2);
    // triangles, counter-clockwise, with diagonals labelled -id so pieces across one can be re-joined
    const tris: (Piece & { b: [number, number, number, number] })[] = [];
    for (let i = 0; i < idx.length; i += 3) {
      const v = [idx[i]!, idx[i + 1]!, idx[i + 2]!];
      const p = v.flatMap((k) => [flat[2 * k]!, flat[2 * k + 1]!]);
      const A = area(p);
      if (Math.abs(A) < 1e-9) continue;
      if (A < 0) { v.reverse(); p.splice(0, 6, ...v.flatMap((k) => [flat[2 * k]!, flat[2 * k + 1]!])); }
      const e = [0, 1, 2].map((k) => {
        const a = v[k]!, b = v[(k + 1) % 3]!;
        return isSide(a, b) ? 1 : -(Math.min(a, b) * 65536 + Math.max(a, b)) - 2;
      });
      tris.push({ p, e, b: [Math.min(p[0]!, p[2]!, p[4]!), Math.min(p[1]!, p[3]!, p[5]!), Math.max(p[0]!, p[2]!, p[4]!), Math.max(p[1]!, p[3]!, p[5]!)] });
    }
    // jittered sites
    const b = bounds([reg]), nx = Math.max(1, Math.round((b.x1 - b.x0) / o.cell)), ny = Math.max(1, Math.round((b.y1 - b.y0) / o.cell));
    const cw = (b.x1 - b.x0) / nx, ch = (b.y1 - b.y0) / ny, sites: number[] = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) sites.push(b.x0 + cw * (i + 0.05 + 0.9 * r()), b.y0 + ch * (j + 0.05 + 0.9 * r()));
    const R = 2.6 * Math.max(cw, ch);
    for (let s = 0; s < sites.length; s += 2) {
      const sx = sites[s]!, sy = sites[s + 1]!;
      let cell: Piece | null = { p: [b.x0 - 1, b.y0 - 1, b.x1 + 1, b.y0 - 1, b.x1 + 1, b.y1 + 1, b.x0 - 1, b.y1 + 1], e: [1, 1, 1, 1] };
      const planes: number[] = [];
      for (let q = 0; q < sites.length && cell; q += 2) {
        if (q === s) continue;
        const dx = sites[q]! - sx, dy = sites[q + 1]! - sy, d = Math.hypot(dx, dy);
        if (d > R * 2 || d < 1e-9) continue;
        const c = (dx * (sx + dx / 2) + dy * (sy + dy / 2)) / d + EPS;
        const nextCell = clip(cell, dx / d, dy / d, c);
        if (nextCell && nextCell.e.length !== cell.e.length || nextCell?.p.some((v, k) => v !== cell!.p[k])) planes.push(dx / d, dy / d, c);
        cell = nextCell;
      }
      if (!cell) continue;
      let cx0 = Infinity, cy0 = Infinity, cx1 = -Infinity, cy1 = -Infinity;
      for (let k = 0; k < cell.p.length; k += 2) { cx0 = Math.min(cx0, cell.p[k]!); cx1 = Math.max(cx1, cell.p[k]!); cy0 = Math.min(cy0, cell.p[k + 1]!); cy1 = Math.max(cy1, cell.p[k + 1]!); }
      const found: Piece[] = [];
      for (const t of tris) {
        if (t.b[0] > cx1 || t.b[2] < cx0 || t.b[1] > cy1 || t.b[3] < cy0) continue;
        let p: Piece | null = t;
        for (let k = 0; k < planes.length && p; k += 3) p = clip(p, planes[k]!, planes[k + 1]!, planes[k + 2]!);
        if (p && Math.abs(area(p.p)) > 1e-8) found.push(p);
      }
      // connected fragments are one shard
      const root = found.map((_, i) => i), find = (i: number): number => (root[i] === i ? i : (root[i] = find(root[i]!)));
      const seen = new Map<number, number>();
      found.forEach((p, i) => p.e.forEach((e) => {
        if (e >= 0) return;
        const j = seen.get(e);
        if (j === undefined) seen.set(e, i); else root[find(i)] = find(j);
      }));
      const groups = new Map<number, Piece[]>();
      found.forEach((p, i) => { const k = find(i); groups.set(k, [...(groups.get(k) ?? []), { p: p.p, e: p.e.map((e) => (e > 0 ? 1 : 0)) }]); });
      for (const pieces of groups.values()) {
        let A = 0, mx = 0, my = 0;
        for (const { p } of pieces) {
          const a = area(p);
          let gx = 0, gy = 0;
          for (let k = 0; k < p.length; k += 2) { gx += p[k]!; gy += p[k + 1]!; }
          A += a; mx += (a * gx * 2) / p.length; my += (a * gy * 2) / p.length;
        }
        plates.push(place(o, pieces, mx / A, my / A, r));
      }
    }
  }
  return { light: o.light, rec: o.rec, plates };
};

const place = (o: SolveOptions, pieces: Piece[], x: number, y: number, r: () => number): Plate => {
  const w = at(o.rec, x, y), d = rayTo(o.light, w), x0 = sub(w, mul(d, o.depth(x, y, r))), tilt = o.tilt ?? 0.7;
  let n: V3;
  if (o.hideFrom) {
    const a = norm(o.hideFrom), p = norm(sub(d, mul(a, dot(a, d)))), q = cross(a, p), f = (r() * 2 - 1) * tilt * 1.05;
    n = add(mul(p, Math.cos(f)), mul(q, Math.sin(f)));
  } else {
    const p = norm(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), q = cross(d, p), f = r() * Math.PI * 2, g = Math.sqrt(r()) * tilt * 1.15;
    n = add(mul(d, Math.cos(g)), mul(add(mul(p, Math.cos(f)), mul(q, Math.sin(f))), Math.sin(g)));
  }
  if (dot(n, d) > 0) n = mul(n, -1);
  return { x0, n: norm(n), t: o.thick?.(r) ?? 0.05, m: o.material?.(r) ?? PLASTER, k: r(), pieces };
};

export interface Mesh {
  position: Float32Array;
  normal: Float32Array;
  /** Target coordinates of the vertex: where its ray lands. */
  target: Float32Array;
  /** Shard centre (xyz) and its random k. */
  shard: Float32Array;
  count: number;
}

/** Turn plates into triangles, for one kind of material. */
export const buildMesh = (sets: readonly ShardSet[], want: (m: number) => boolean): Mesh => {
  let n = 0;
  for (const s of sets) for (const p of s.plates) if (want(p.m)) for (const { e } of p.pieces) {
    n += (e.length - 2) * 3 * (p.t > 0 ? 2 : 1);
    if (p.t > 0) n += e.reduce((a, b) => a + b, 0) * 6;
  }
  const m: Mesh = { position: new Float32Array(n * 3), normal: new Float32Array(n * 3), target: new Float32Array(n * 2), shard: new Float32Array(n * 4), count: n };
  let i = 0;
  for (const s of sets) for (const p of s.plates) {
    if (!want(p.m)) continue;
    const c = p.x0;
    const put = (v: V3, nn: V3, tx: number, ty: number) => {
      m.position.set(v, i * 3); m.normal.set(nn, i * 3); m.target[i * 2] = tx; m.target[i * 2 + 1] = ty;
      m.shard.set(c, i * 4); m.shard[i * 4 + 3] = p.m + Math.min(p.k, 0.999); i++;
    };
    for (const { p: q, e } of p.pieces) {
      const f: V3[] = [], g: V3[] = [];
      for (let k = 0; k < q.length; k += 2) {
        const w = at(s.rec, q[k]!, q[k + 1]!), v = lift(s.light, w, p.x0, p.n);
        f.push(v);
        if (p.t > 0) g.push('dir' in s.light ? add(v, mul(s.light.dir, p.t)) : add(s.light.pos, mul(sub(v, s.light.pos), 1 + p.t / len(sub(v, s.light.pos)))));
      }
      const T = (k: number) => [q[2 * k]!, q[2 * k + 1]!] as const, L = f.length, back = mul(p.n, -1);
      for (let k = 1; k < L - 1; k++) {
        for (const j of [0, k, k + 1]) put(f[j]!, p.n, ...T(j));
        if (p.t > 0) for (const j of [0, k + 1, k]) put(g[j]!, back, ...T(j));
      }
      if (p.t > 0) for (let k = 0; k < L; k++) {
        if (!e[k]) continue;
        const j = (k + 1) % L;
        let nn = norm(cross(sub(f[j]!, f[k]!), sub(g[k]!, f[k]!)));
        let mid: V3 = [0, 0, 0];
        for (const v of f) mid = add(mid, mul(v, 1 / L));
        if (dot(nn, sub(f[k]!, mid)) < 0) nn = mul(nn, -1);
        put(f[k]!, nn, ...T(k)); put(g[k]!, nn, ...T(k)); put(f[j]!, nn, ...T(j));
        put(f[j]!, nn, ...T(j)); put(g[k]!, nn, ...T(k)); put(g[j]!, nn, ...T(j));
      }
    }
  }
  return m;
};
