/** A small CPU ray marcher: distance fields, soft shadows, occlusion, adaptive anti-aliasing. */
import { clamp, hash, unlin, type Pic, type RGB } from './kit';

export type V = [number, number, number];
export const v = (x: number, y: number, z: number): V => [x, y, z];
export const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a: V): V => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const refl = (d: V, n: V): V => add(d, n, -2 * dot(d, n));
export const scale = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];
export const mul = (a: RGB, b: RGB): RGB => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
export const plus = (a: RGB, b: RGB, k = 1): RGB => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

export type Field = (x: number, y: number, z: number) => number;
export const box = (x: number, y: number, z: number, a: number, b: number, c: number, r = 0) => {
  const X = Math.abs(x) - a + r, Y = Math.abs(y) - b + r, Z = Math.abs(z) - c + r;
  return Math.hypot(Math.max(X, 0), Math.max(Y, 0), Math.max(Z, 0)) + Math.min(Math.max(X, Y, Z), 0) - r;
};
export const march = (f: Field, o: V, d: V, near: number, far: number, steps = 110, k = 1) => {
  let t = near;
  for (let i = 0; i < steps && t < far; i++) { const h = f(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t); if (h < 0.0004 * t + 1e-5) return t; t += h * k; }
  return t < far ? (f(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t) < 0.01 * t ? t : far) : far;
};
export const normal = (f: Field, p: V, e = 0.0015): V => {
  const [x, y, z] = p, a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e);
  return norm([a - b - c + d, -a - b + c + d, -a + b - c + d]);
};
/** Penumbra widens with distance, as it does from a real lamp. `w` is the lamp's angular size. */
export const shadow = (f: Field, p: V, l: V, max: number, w = 0.05, t0 = 0.02) => {
  let r = 1, t = t0;
  for (let i = 0; i < 60 && t < max; i++) { const h = f(p[0] + l[0] * t, p[1] + l[1] * t, p[2] + l[2] * t); r = Math.min(r, h / (w * t)); if (r < -1) break; t += clamp(Math.abs(h), 0.008, 0.35); }
  r = clamp(r, -1, 1); return 0.25 * (1 + r) * (1 + r) * (2 - r);
};
export const occ = (f: Field, p: V, n: V, s = 0.35) => {
  let o = 0, k = 1;
  for (let i = 1; i <= 5; i++) { const h = (s * i) / 5; o += (h - f(p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h)) * k; k *= 0.72; }
  return clamp(1 - (o * 1.15) / s);
};
export const ggx = (n: V, d: V, l: V, rough: number) => {
  const h = norm(add(l, d, -1)), nh = Math.max(0, dot(n, h)), a = rough * rough, q = nh * nh * (a * a - 1) + 1;
  return (a * a) / (Math.PI * q * q) * Math.max(0, dot(n, l)) * 0.25;
};
export const fres = (n: V, d: V, f0 = 0.04) => f0 + (1 - f0) * Math.pow(1 - clamp(-dot(n, d)), 5);

export interface Cam { eye: V; at: V; fov: number; shift?: [number, number] }
export const lens = ({ eye, at, fov, shift = [0, 0] }: Cam, w: number, h: number) => {
  const f = norm(add(at, eye, -1)), r = norm(cross(f, [0, 1, 0])), u = cross(r, f), k = Math.tan((fov * Math.PI) / 360);
  return {
    ray: (x: number, y: number): V => { const a = ((x / w) * 2 - 1 + shift[0]) * k * (w / h), b = (1 - (y / h) * 2 + shift[1]) * k; return norm([f[0] + r[0] * a + u[0] * b, f[1] + r[1] * a + u[1] * b, f[2] + r[2] * a + u[2] * b]); },
    /** World point to pixel. */
    see: (p: V): [number, number, number] => { const q = add(p, eye, -1), z = dot(q, f); return [((dot(q, r) / z / k / (w / h) - shift[0] + 1) / 2) * w, ((1 - dot(q, u) / z / k + shift[1]) / 2) * h, z]; },
  };
};
/** Filmic shoulder that leaves the mid tones alone. */
export const film = (x: number) => { x = Math.max(0, x); return x < 0.6 ? x : 0.6 + 0.4 * (1 - Math.exp(-(x - 0.6) / 0.4)); };
export const render = (w: number, h: number, f: (x: number, y: number) => RGB, tol = 7, extra = 5): Pic => {
  if (process.env.ART_FAST && w > 900) { // quick look while composing
    const s = render(w / 4, h / 4, (x, y) => f(x * 4, y * 4), 1e9), d = new Uint8Array(w * h * 3);
    for (let j = 0, q = 0; j < h; j++) for (let i = 0; i < w; i++, q += 3) { const k = ((j >> 2) * s.w + (i >> 2)) * 3; d[q] = s.d[k]!; d[q + 1] = s.d[k + 1]!; d[q + 2] = s.d[k + 2]!; }
    return { d, w, h };
  }
  const a = new Float32Array(w * h * 3), d = new Uint8Array(w * h * 3), go = (x: number, y: number) => { const c = f(x, y); return [unlin(film(c[0])), unlin(film(c[1])), unlin(film(c[2]))] as const; };
  for (let j = 0, q = 0; j < h; j++) for (let i = 0; i < w; i++) { const c = go(i + 0.5, j + 0.5); a[q++] = c[0]; a[q++] = c[1]; a[q++] = c[2]; }
  for (let j = 0, q = 0; j < h; j++) for (let i = 0; i < w; i++, q += 3) {
    let e = 0;
    for (const o of [i ? -3 : 0, i < w - 1 ? 3 : 0, j ? -w * 3 : 0, j < h - 1 ? w * 3 : 0]) e = Math.max(e, Math.abs(a[q]! - a[q + o]!), Math.abs(a[q + 1]! - a[q + 1 + o]!), Math.abs(a[q + 2]! - a[q + 2 + o]!));
    let r = a[q]!, g = a[q + 1]!, b = a[q + 2]!;
    if (e > tol) { for (let s = 0; s < extra; s++) { const c = go(i + ((s * 0.618 + 0.31) % 1), j + (s + 0.5) / extra); r += c[0]; g += c[1]; b += c[2]; } r /= extra + 1; g /= extra + 1; b /= extra + 1; }
    const n = hash(i, j, 3) - 0.5; d[q] = clamp(r + n, 0, 255) + 0.5; d[q + 1] = clamp(g + n, 0, 255) + 0.5; d[q + 2] = clamp(b + n, 0, 255) + 0.5;
  }
  return { d, w, h };
};
/** Distance to a closed outline [x, y][] in 2D, negative inside, baked to a grid for speed. */
export const bake = (p: readonly (readonly [number, number])[], x0: number, y0: number, x1: number, y1: number, n = 260) => {
  const nx = n, ny = Math.round((n * (y1 - y0)) / (x1 - x0)), g = new Float32Array((nx + 1) * (ny + 1));
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + ((x1 - x0) * i) / nx, y = y0 + ((y1 - y0) * j) / ny; let d = 1e9, c = false;
    for (let k = 0, m = p.length - 1; k < p.length; m = k++) {
      const [ax, ay] = p[k]!, [bx, by] = p[m]!, ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay, t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey || 1));
      d = Math.min(d, Math.hypot(wx - ex * t, wy - ey * t));
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) c = !c;
    }
    g[j * (nx + 1) + i] = c ? -d : d;
  }
  return (x: number, y: number) => {
    const u = clamp((x - x0) / (x1 - x0)) * nx, w = clamp((y - y0) / (y1 - y0)) * ny, i = Math.min(nx - 1, u | 0), j = Math.min(ny - 1, w | 0), a = u - i, b = w - j, k = j * (nx + 1) + i;
    const out = Math.hypot(Math.max(x0 - x, x - x1, 0), Math.max(y0 - y, y - y1, 0));
    return (g[k]! * (1 - a) + g[k + 1]! * a) * (1 - b) + (g[k + nx + 1]! * (1 - a) + g[k + nx + 2]! * a) * b + out;
  };
};
/** Any function of (angle, height) round a pot, baked once: x in -PI..PI, y in y0..y1. */
export const wrapBake = (f: (a: number, y: number) => number, y0: number, y1: number, nx = 1400, ny = 700) => {
  const g = new Float32Array(nx * (ny + 1)), T = Math.PI * 2;
  for (let j = 0; j <= ny; j++) for (let i = 0; i < nx; i++) g[j * nx + i] = f((i / nx) * T - Math.PI, y0 + ((y1 - y0) * j) / ny);
  return (a: number, y: number) => {
    let u = (a / T + 0.5) * nx; if (u >= nx) u -= nx; if (u < 0) u = 0; const w = clamp((y - y0) / (y1 - y0)) * ny, i = u | 0, j = Math.min(ny - 1, w | 0), p = u - i, q = w - j, i1 = i + 1 >= nx ? 0 : i + 1, k = j * nx;
    return (g[k + i]! * (1 - p) + g[k + i1]! * p) * (1 - q) + (g[k + nx + i]! * (1 - p) + g[k + nx + i1]! * p) * q;
  };
};
/** Start distances for primary rays: one cone per 8×8 tile, stopped before it could touch anything. */
export const starts = (f: Field, eye: V, ray: (x: number, y: number) => V, w: number, h: number, near: number, far: number, k = 1) => {
  const q = 8, nx = Math.ceil(w / q), ny = Math.ceil(h / q), g = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const d = ray((i + 0.5) * q, (j + 0.5) * q), c = ray((i + 1.1) * q, (j + 1.1) * q), a = Math.hypot(d[0] - c[0], d[1] - c[1], d[2] - c[2]);
    let t = near; for (let s = 0; s < 90 && t < far; s++) { const e = f(eye[0] + d[0] * t, eye[1] + d[1] * t, eye[2] + d[2] * t) * k - a * t; if (e < 0.004) break; t += e; }
    g[j * nx + i] = Math.min(t, far);
  }
  return (x: number, y: number) => g[Math.min(ny - 1, (y / q) | 0) * nx + Math.min(nx - 1, (x / q) | 0)]!;
};
/** Does a ray pass within r (growing by w per unit) of a point? Cheap test before a shadow march. */
export const near = (p: V, l: V, c: V, r: number, w = 0.1) => { const x = c[0] - p[0], y = c[1] - p[1], z = c[2] - p[2], t = Math.max(0, x * l[0] + y * l[1] + z * l[2]), q = r + w * t; return x * x + y * y + z * z - t * t < q * q; };
