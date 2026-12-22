/** CPU scoring: rasterise a sculpture's shadow from its final triangles and compare with the target. */
import { add, cross, dot, mul, norm, sub, type V3 } from './math';
import type { Bounds, Region } from './shapes';
import type { Light, Mesh, Receiver } from './solve';

export interface Bitmap { w: number; h: number; b: Bounds; d: Uint8Array }
export const bitmap = (b: Bounds, res: number): Bitmap => {
  const w = Math.ceil((b.x1 - b.x0) * res), h = Math.ceil((b.y1 - b.y0) * res);
  return { w, h, b, d: new Uint8Array(w * h) };
};

/** Non-zero fill of all regions (even-odd within a region, union across them). */
export const fillRegions = (m: Bitmap, rs: readonly Region[]): Bitmap => {
  const sx = m.w / (m.b.x1 - m.b.x0), sy = m.h / (m.b.y1 - m.b.y0);
  for (const g of rs) {
    const rings = [g.o, ...g.h];
    for (let y = 0; y < m.h; y++) {
      const Y = m.b.y0 + (y + 0.5) / sy, xs: number[] = [];
      for (const r of rings) for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) {
        const a = r[j + 1]!, c = r[i + 1]!;
        if (a > Y !== c > Y) xs.push(((r[i]! - r[j]!) * (Y - a)) / (c - a) + r[j]!);
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2)
        for (let x = Math.max(0, Math.ceil((xs[k]! - m.b.x0) * sx - 0.5)); x < m.w && x + 0.5 < (xs[k + 1]! - m.b.x0) * sx; x++) m.d[y * m.w + x] = 1;
    }
  }
  return m;
};

/** Project every triangle of the mesh along the light onto the receiver and fill it. */
export const fillShadow = (m: Bitmap, mesh: Mesh, light: Light, rec: Receiver): Bitmap => {
  const n = norm(cross(rec.u, rec.v)), uu = dot(rec.u, rec.u), vv = dot(rec.v, rec.v);
  const sx = m.w / (m.b.x1 - m.b.x0), sy = m.h / (m.b.y1 - m.b.y0), q = new Float64Array(mesh.count * 2);
  for (let i = 0; i < mesh.count; i++) {
    const p: V3 = [mesh.position[i * 3]!, mesh.position[i * 3 + 1]!, mesh.position[i * 3 + 2]!];
    const d = 'dir' in light ? light.dir : norm(sub(p, light.pos));
    const w = sub(add(p, mul(d, dot(n, sub(rec.origin, p)) / dot(n, d))), rec.origin);
    q[i * 2] = (dot(w, rec.u) / uu - m.b.x0) * sx; q[i * 2 + 1] = (dot(w, rec.v) / vv - m.b.y0) * sy;
  }
  for (let i = 0; i < mesh.count; i += 3) {
    let ax = q[2 * i]!, ay = q[2 * i + 1]!, bx = q[2 * i + 2]!, by = q[2 * i + 3]!;
    const cx = q[2 * i + 4]!, cy = q[2 * i + 5]!;
    const A = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (Math.abs(A) < 1e-9) continue;
    if (A < 0) { [ax, bx] = [bx, ax]; [ay, by] = [by, ay]; }
    const X0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), X1 = Math.min(m.w - 1, Math.ceil(Math.max(ax, bx, cx)));
    const Y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), Y1 = Math.min(m.h - 1, Math.ceil(Math.max(ay, by, cy)));
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
      const px = x + 0.5, py = y + 0.5;
      if ((bx - ax) * (py - ay) - (by - ay) * (px - ax) >= 0 && (cx - bx) * (py - by) - (cy - by) * (px - bx) >= 0 && (ax - cx) * (py - cy) - (ay - cy) * (px - cx) >= 0) m.d[y * m.w + x] = 1;
    }
  }
  return m;
};

export const iou = (a: Bitmap, b: Bitmap, dx = 0, dy = 0): number => {
  let i = 0, u = 0;
  for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
    const X = x + dx, Y = y + dy;
    const p = a.d[y * a.w + x]!, q = X >= 0 && Y >= 0 && X < b.w && Y < b.h ? b.d[Y * b.w + X]! : 0;
    i += p & q; u += p | q;
  }
  return u ? i / u : 1;
};

/** iou() for many shifts of the same pair: same numbers, but counted over the target's ink with a summed table for the rest. */
const shifter = (a: Bitmap, b: Bitmap) => {
  const ink: number[] = []; for (let k = 0; k < a.d.length; k++) if (a.d[k]) ink.push(k);
  const X = Int32Array.from(ink, (k) => k % a.w), Y = Int32Array.from(ink, (k) => Math.floor(k / a.w)), W = b.w + 1, S = new Int32Array(W * (b.h + 1));
  for (let y = 0; y < b.h; y++) for (let x = 0, r = 0; x < b.w; x++) { r += b.d[y * b.w + x]!; S[(y + 1) * W + x + 1] = S[y * W + x + 1]! + r; }
  const lim = (v: number, m: number) => Math.min(m, Math.max(0, v));
  return (dx: number, dy: number, beat = -1): number => {
    const x0 = lim(dx, b.w), x1 = lim(dx + a.w, b.w), y0 = lim(dy, b.h), y1 = lim(dy + a.h, b.h), n = S[y1 * W + x1]! - S[y0 * W + x1]! - S[y1 * W + x0]! + S[y0 * W + x0]!;
    if (Math.min(n, ink.length) / Math.max(n, ink.length, 1) <= beat) return -1; // could not win even if it lay perfectly
    let i = 0; for (let k = 0; k < X.length; k++) { const x = X[k]! + dx, y = Y[k]! + dy; if (x >= 0 && y >= 0 && x < b.w && y < b.h) i += b.d[y * b.w + x]!; }
    const u = ink.length + n - i; return u ? i / u : 1;
  };
};
/** Best IoU over all shifts: a shadow that merely slides sideways still scores 1, so passing "<= 0.5" means it broke up. */
export const iouAligned = (target: Bitmap, shadow: Bitmap): number => {
  // compare ink mass row/col profiles is not enough; do a coarse-to-fine search instead
  const at = shifter(target, shadow); let best = 0, bx = 0, by = 0;
  const RX = Math.floor(target.w / 2), RY = Math.floor(target.h / 2), s = Math.max(2, Math.round(target.h / 14));
  for (let y = -RY; y <= RY; y += s) for (let x = -RX; x <= RX; x += s) { const v = at(x, y, best); if (v > best) { best = v; bx = x; by = y; } }
  for (let k = s; k >= 1; k = k > 1 ? Math.ceil(k / 2) : 0) {
    const ox = bx, oy = by;
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const v = at(ox + x * k, oy + y * k, best); if (v > best) { best = v; bx = ox + x * k; by = oy + y * k; } }
  }
  return best;
};
