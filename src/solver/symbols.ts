/** Project symbols, drawn in code on a -1..1 square. Strokes stay thin enough to break up when the light moves. */
import type { Region } from './shapes';

const TAU = Math.PI * 2;
const loop = (n: number, f: (t: number, i: number) => readonly [number, number]): number[] => Array.from({ length: n }, (_, i) => f(i / n, i)).flat();
const disc = (x: number, y: number, r: number, n = 40): Region => ({ o: loop(n, (t) => [x + r * Math.cos(t * TAU), y + r * Math.sin(t * TAU)]), h: [] });
const ring = (x: number, y: number, r: number, w: number, n = 64, sq = 1): Region => ({
  o: loop(n, (t) => [x + r * Math.cos(t * TAU), y + r * sq * Math.sin(t * TAU)]),
  h: [loop(n, (t) => [x + (r - w) * Math.cos(-t * TAU), y + (r * sq - w) * Math.sin(-t * TAU)])],
});
const poly = (...p: number[]): Region => ({ o: p, h: [] });
/** Ribbon along a curve; width may vary. */
const band = (n: number, f: (t: number) => readonly [number, number], w: (t: number) => number): Region => {
  const a: number[] = [], b: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, [x, y] = f(t), [x0, y0] = f(Math.max(0, t - 1e-3)), [x1, y1] = f(Math.min(1, t + 1e-3)), l = Math.hypot(x1 - x0, y1 - y0) || 1;
    const nx = (-(y1 - y0) / l) * w(t) * 0.5, ny = ((x1 - x0) / l) * w(t) * 0.5;
    a.push(x + nx, y + ny); b.unshift(x - nx, y - ny);
  }
  return { o: [...a, ...b], h: [] };
};
const line = (x0: number, y0: number, x1: number, y1: number, w: number): Region => band(1, (t) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t], () => w);

/** Half the emblem's size as a share of the picture's height: small enough that a case study's cover never crops it. */
export const EMBLEM = 0.36;
export const SYMBOLS: Record<string, () => Region[]> = {
  /** Moon over three tides. */
  tide: () => [ring(0.42, 0.58, 0.42, 0.17), ...[-0.02, -0.42, -0.82].map((y, i) => band(48, (t) => [-1 + 2 * t, y + (0.15 - i * 0.02) * Math.sin(t * TAU * 1.5 + i * 0.9)], (t) => 0.2 * Math.min(1, Math.sin(t * Math.PI) * 3 + 0.12)))],
  /** Three orbits and their planets. */
  orbit: () => [disc(0, 0, 0.17), ring(0, 0, 0.44, 0.075), ring(0, 0, 0.72, 0.075), ring(0, 0, 1, 0.075, 80), disc(0.29, 0.29, 0.13), disc(-0.68, 0.12, 0.15), disc(0.42, -0.86, 0.18)],
  /** A leaf, cut along its veins. */
  leaf: () => {
    const half = (s: number) => [0, 1, 2, 3, 4].map((k) => {
      const a = k / 5 + 0.012, b = (k + 1) / 5 - 0.03, w = (t: number) => 0.74 * Math.sin(Math.PI * Math.pow(Math.min(1, Math.max(0, t)), 0.8));
      const Y = (t: number) => -0.72 + 1.72 * t, pts: number[] = [0.045 * s, Y(a), 0.045 * s, Y(b)];
      for (let i = 8; i >= 0; i--) { const t = a + ((b - a) * i) / 8; pts.push(s * Math.max(0.05, w(t)), Y(t) + 0.13 * Math.min(1, w(t) * 2)); }
      return { o: s > 0 ? pts.slice().reduce<number[]>((o, _, i) => (i % 2 ? o : [pts[i]!, pts[i + 1]!, ...o]), []) : pts, h: [] } as Region;
    });
    return [...half(1), ...half(-1), line(0, -1, 0, -0.7, 0.09)];
  },
  /** Plumb bob on its line. */
  plumb: () => [line(0, 1, 0, 0.34, 0.07), line(-0.5, 0.96, 0.5, 0.96, 0.08), poly(-0.2, 0.18, 0.2, 0.18, 0.2, 0.36, -0.2, 0.36), poly(-0.46, 0.02, 0, 0.02, 0, 0.13, -0.46, 0.13), poly(0, 0.02, 0.46, 0.02, 0.46, 0.13, 0, 0.13),
    poly(-0.44, -0.03, -0.05, -0.03, -0.05, -0.92, -0.2, -0.56), poly(0.05, -0.03, 0.44, -0.03, 0.2, -0.56, 0.05, -0.92)],
  /** A fan, or a curtain going up. */
  fan: () => [...Array.from({ length: 7 }, (_, i) => {
    const a = Math.PI * (0.06 + (i * 0.88) / 7), b = Math.PI * (0.06 + ((i + 0.78) * 0.88) / 7), p: number[] = [];
    const m = (a + b) / 2, P = (r: number, t: number) => [r * Math.cos(t), r * 1.55 * Math.sin(t) - 0.72];
    p.push(...P(0.28, a)); for (let k = 0; k <= 8; k++) { const t = a + ((b - a) * k) / 8; p.push(...P(1 + 0.09 * Math.cos(((t - m) / (b - a)) * Math.PI), t)); } p.push(...P(0.28, b));
    return { o: p, h: [] } as Region;
  }), disc(0, -0.76, 0.15)],
  /** A pot, banded. */
  pot: () => {
    const W = (t: number) => 0.3 + 0.42 * Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.12)) - 0.1 * t;
    return Array.from({ length: 6 }, (_, i) => {
      const a = i / 6, b = (i + (i === 5 ? 1 : 0.8)) / 6, w = (t: number) => (i === 5 ? 0.36 : W(t)), o: number[] = [];
      for (let k = 0; k <= 5; k++) { const t = a + ((b - a) * k) / 5; o.push(w(t), -1 + 2 * t); }
      for (let k = 5; k >= 0; k--) { const t = a + ((b - a) * k) / 5; o.push(-w(t), -1 + 2 * t); }
      return { o, h: [] } as Region;
    });
  },
  /** Compass needle in a ring. */
  compass: () => [ring(0, 0, 1, 0.11, 80), poly(0, -0.8, 0.2, 0, 0.0, 0.8, 0.0, 0.0), poly(0, 0.8, -0.2, 0, 0, -0.8, 0, 0), line(-0.78, 0, -0.32, 0, 0.1), line(0.32, 0, 0.78, 0, 0.1)],
  /** Pennant. */
  flag: () => [line(-0.62, -1, -0.62, 1, 0.13), poly(-0.48, 0.92, -0.48, 0.52, 0.42, 0.42, 0.9, 0.34), poly(-0.48, 0.42, -0.48, 0.02, 0.62, 0.2, 0.46, 0.32), line(-0.9, -0.96, -0.3, -0.96, 0.1)],
  /** Turbine. */
  turbine: () => [disc(0, 0.28, 0.1, 20), ...[90, 210, 330].map((d) => { const a = (d * Math.PI) / 180; return band(10, (t) => [Math.cos(a) * (0.12 + 0.6 * t), 0.28 + Math.sin(a) * (0.12 + 0.6 * t)], (t) => 0.2 * (1 - t) * Math.min(1, t * 5 + 0.3) + 0.03); }), band(1, (t) => [0, 0.16 - 1.16 * t], (t) => 0.07 + 0.07 * t), line(-0.36, -0.96, 0.36, -0.96, 0.08)],
  /** Crescent and three bars. */
  moon: () => {
    const p: number[] = [];
    for (let i = 0; i <= 30; i++) { const a = Math.PI * (0.32 + (1.36 * i) / 30); p.push(-0.1 + 0.9 * Math.cos(a), 0.9 * Math.sin(a)); }
    for (let i = 30; i >= 0; i--) { const a = Math.PI * (0.42 + (1.16 * i) / 30); p.push(0.2 + 0.79 * Math.cos(a), 0.79 * Math.sin(a)); }
    return [{ o: p, h: [] }, line(0.12, -0.24, 0.12, 0.24, 0.13), line(0.42, -0.46, 0.42, 0.46, 0.13), line(0.72, -0.16, 0.72, 0.16, 0.13)];
  },
  /** Ship. */
  ship: () => [poly(-0.92, -0.42, 0.92, -0.42, 0.62, -0.78, -0.62, -0.78), line(0, -0.42, 0, 1, 0.08), poly(0.1, -0.26, 0.76, -0.26, 0.1, 0.84), poly(-0.1, -0.26, -0.1, 0.62, -0.62, -0.26), line(-0.8, -0.93, 0.8, -0.93, 0.08)],
  /** Quill. */
  quill: () => {
    const c = Math.cos(-0.62), q = Math.sin(-0.62), turn = (r: Region): Region => ({ o: r.o.map((_, i) => (i % 2 ? q * r.o[i - 1]! + c * r.o[i]! : c * r.o[i]! - q * r.o[i + 1]!)), h: [] });
    const vane = (s: number, n: number, wide: number) => Array.from({ length: n }, (_, k) => {
      const a = k / n, b = (k + 0.84) / n, w = (t: number) => wide * Math.pow(Math.sin(Math.PI * (0.1 + 0.88 * t)), 0.7), Y = (t: number) => -0.5 + 1.6 * t;
      return poly(s * 0.05, Y(a), s * w(a), Y(a) + 0.2, s * w(b), Y(b) + 0.16, s * 0.05, Y(b));
    });
    return [...vane(1, 5, 0.34), ...vane(-1, 4, 0.26), band(12, (t) => [0.05 * Math.sin(t * 3), -1.16 + 2.2 * t], (t) => 0.075 - 0.02 * t)].map(turn);
  },
};
export type SymbolName = keyof typeof SYMBOLS;
