/** Smooth monotone curves through keys: holds stay flat, nothing overshoots, so the sun never jumps or doubles back. */
export interface Key { y: number; v: readonly number[] }
export class Track {
  private m: number[][];
  constructor(readonly keys: Key[]) {
    keys.sort((a, b) => a.y - b.y);
    for (let i = keys.length - 1; i > 0; i--) if (keys[i]!.y - keys[i - 1]!.y < 1) keys.splice(i, 1);
    const n = keys.length, w = keys[0]!.v.length;
    this.m = keys.map(() => new Array<number>(w).fill(0));
    for (let c = 0; c < w; c++) for (let i = 1; i < n - 1; i++) {
      const h0 = keys[i]!.y - keys[i - 1]!.y, h1 = keys[i + 1]!.y - keys[i]!.y;
      const d0 = (keys[i]!.v[c]! - keys[i - 1]!.v[c]!) / h0, d1 = (keys[i + 1]!.v[c]! - keys[i]!.v[c]!) / h1;
      this.m[i]![c] = d0 * d1 <= 0 ? 0 : (3 * (h0 + h1)) / ((2 * h1 + h0) / d0 + (h1 + 2 * h0) / d1);
    }
  }
  at(y: number, out: number[]): number[] {
    const k = this.keys, n = k.length;
    if (y <= k[0]!.y || n === 1) return copy(k[0]!.v, out);
    if (y >= k[n - 1]!.y) return copy(k[n - 1]!.v, out);
    let i = 0; while (y > k[i + 1]!.y) i++;
    const h = k[i + 1]!.y - k[i]!.y, t = (y - k[i]!.y) / h, t2 = t * t, t3 = t2 * t;
    const a = 2 * t3 - 3 * t2 + 1, b = (t3 - 2 * t2 + t) * h, c = -2 * t3 + 3 * t2, d = (t3 - t2) * h;
    for (let q = 0; q < k[i]!.v.length; q++) out[q] = a * k[i]!.v[q]! + b * this.m[i]![q]! + c * k[i + 1]!.v[q]! + d * this.m[i + 1]![q]!;
    return out;
  }
}
const copy = (v: readonly number[], o: number[]) => { for (let i = 0; i < v.length; i++) o[i] = v[i]!; return o; };
export const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
export const smooth = (a: number, b: number, v: number): number => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a: number, b: number, k: number, dt: number): number => a + (b - a) * (1 - Math.exp(-k * dt));
