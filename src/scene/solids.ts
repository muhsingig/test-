/** Plain solids (rods, pierced screen) in the same vertex layout as shards, so they cast through the same map. */
import type { Mesh as Tri } from '../solver/solve';

class Bag {
  p: number[] = []; n: number[] = []; s: number[] = [];
  quad(a: number[], b: number[], c: number[], d: number[], n: number[], k: number): void { for (const v of [a, b, c, a, c, d]) { this.p.push(...v); this.n.push(...n); this.s.push(0, 0, 0, k); } }
  tri(a: number[], b: number[], c: number[], n: number[], k: number): void { for (const v of [a, b, c]) { this.p.push(...v); this.n.push(...n); this.s.push(0, 0, 0, k); } }
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, k: number): void {
    const q = (f: number[][], n: number[]) => this.quad(f[0]!, f[1]!, f[2]!, f[3]!, n, k);
    q([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1]); q([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1]);
    q([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0]); q([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0]);
    q([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0]);
  }
  mesh(): Tri { const c = this.p.length / 3; return { position: new Float32Array(this.p), normal: new Float32Array(this.n), target: new Float32Array(c * 2), shard: new Float32Array(this.s), count: c }; }
}
export const rod = (h: number, w: number, k: number): Tri => { const b = new Bag(); b.box(-w / 2, 0, -w / 2, w / 2, h, w / 2, k); return b.mesh(); };

/** Aluminium sheet with real holes. `grid` is light per cell from the top left; more light, bigger hole. */
export const pierced = async (grid: Uint8Array, cols: number, rows: number, w: number, h: number, y0: number, rim: number, k: number, breathe: () => Promise<void>): Promise<Tri> => {
  const b = new Bag(), cw = w / cols, ch = h / rows, N = 8, n = [0, 0, 1];
  for (let j = 0; j < rows; j++) { if (j % 12 === 11) await breathe(); for (let i = 0; i < cols; i++) {
    const x = -w / 2 + cw * i, y = y0 + h - ch * (j + 1), v = grid[j * cols + i]! / 255, r = Math.min(0.545, Math.sqrt((0.86 * v) / Math.PI)) * cw, cx = x + cw / 2, cy = y + ch / 2;
    if (r < cw * 0.07) { b.quad([x, y, 0], [x + cw, y, 0], [x + cw, y + ch, 0], [x, y + ch, 0], n, k); continue; }
    const P = Array.from({ length: N }, (_, q) => { const a = ((q + 0.5) / N) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), f = 0.5 / Math.max(Math.abs(c), Math.abs(s)); return [cx + r * Math.min(1, (f * cw * 0.985) / r) * c, cy + r * Math.min(1, (f * ch * 0.985) / r) * s, cx + f * cw * c, cy + f * ch * s]; });
    for (let q = 0; q < N; q++) { const a = P[q]!, c = P[(q + 1) % N]!; b.quad([a[0]!, a[1]!, 0], [a[2]!, a[3]!, 0], [c[2]!, c[3]!, 0], [c[0]!, c[1]!, 0], n, k); }
    for (const [sx, sy] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) {
      const X = x + sx * cw, Y = y + sy * ch, near = P.filter((p) => Math.hypot(p[2]! - X, p[3]! - Y) < cw * 0.45); if (near.length >= 2) b.tri([X, Y, 0], [near[0]![2]!, near[0]![3]!, 0], [near[1]![2]!, near[1]![3]!, 0], n, k);
    }
  } }
  const T = 0.05;
  b.box(-w / 2 - rim, 0, -T, -w / 2, y0 + h + rim, T, k); b.box(w / 2, 0, -T, w / 2 + rim, y0 + h + rim, T, k);
  b.box(-w / 2, y0 + h, -T, w / 2, y0 + h + rim, T, k); b.box(-w / 2, 0, -T, w / 2, y0, T, k);
  return b.mesh();
};
