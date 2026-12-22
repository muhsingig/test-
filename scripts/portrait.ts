/** The portrait as a grid of hole sizes. A real /public/portrait.jpg wins; otherwise a bust is modelled and lit here. */
import { existsSync } from 'node:fs';
import sharp from 'sharp';
export const COLS = 60, ROWS = 75;

type V = [number, number, number];
const len = (x: number, y: number, z: number) => Math.hypot(x, y, z);
const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);
const ell = (p: V, c: V, r: V) => { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2], k = len(x, y, z); return k < 1e-6 ? -Math.min(...r) : (k * (k - 1)) / len(x / r[0], y / r[1], z / r[2]); };
const cap = (p: V, a: V, b: V, r0: number, r1: number) => { const d: V = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], q: V = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], t = Math.min(1, Math.max(0, (q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2))); return len(q[0] - d[0] * t, q[1] - d[1] * t, q[2] - d[2] * t) - (r0 + (r1 - r0) * t); };

/** Head in its own space: y up, face towards +z, chin about -1, crown about 1.05. Returns distance and what it is. */
const head = (q: V): [number, number] => {
  const p: V = [Math.abs(q[0]), q[1], q[2]];
  let d = ell(p, [0, 0.30, -0.10], [0.70, 0.76, 0.84]);                      // skull
  d = smin(d, ell(p, [0, -0.22, 0.14], [0.53, 0.66, 0.58]), 0.22);            // face
  d = smin(d, ell(p, [0, -0.76, 0.36], [0.24, 0.17, 0.22]), 0.22);            // chin
  d = smin(d, ell(p, [0.40, -0.44, 0.02], [0.13, 0.26, 0.30]), 0.30);        // jaw
  d = smin(d, ell(p, [0.34, -0.08, 0.50], [0.17, 0.12, 0.15]), 0.16);         // cheekbone
  d = smin(d, ell(p, [0.22, 0.20, 0.62], [0.26, 0.075, 0.10]), 0.10);         // brow
  d = smax(d, -ell(p, [0.245, 0.055, 0.80], [0.17, 0.10, 0.17]), 0.12);       // socket
  d = smin(d, ell(p, [0.245, 0.045, 0.555], [0.115, 0.085, 0.10]), 0.03);     // eye
  d = smin(d, cap(p, [0, 0.12, 0.66], [0, -0.24, 0.86], 0.055, 0.095), 0.09); // nose
  d = smin(d, ell(p, [0.085, -0.26, 0.76], [0.07, 0.06, 0.08]), 0.05);
  d = smin(d, ell(p, [0.06, -0.455, 0.69], [0.17, 0.045, 0.09]), 0.05);       // lips
  d = smin(d, ell(p, [0, -0.545, 0.67], [0.15, 0.055, 0.09]), 0.05);
  d = smax(d, -ell(p, [0, -0.50, 0.80], [0.20, 0.014, 0.10]), 0.03);
  d = smin(d, ell(p, [0.70, -0.02, -0.08], [0.07, 0.19, 0.12]), 0.05);        // ear
  let m = 0;
  // hair: short at the sides, a side parting, longer and swept back on top
  const comb = 0.012 * Math.sin(q[0] * 16 + q[2] * 22 + q[1] * 5);
  let hair = ell(q, [0, 0.36, -0.17], [0.735, 0.75, 0.85]);
  hair = smin(hair, ell(q, [-0.12, 0.88, 0.16], [0.58, 0.27, 0.58]) + comb, 0.2);
  hair = smin(hair, ell(q, [-0.30, 0.86, 0.46], [0.34, 0.20, 0.26]) + comb, 0.16);
  const line = 0.60 - 0.10 * Math.abs(q[0]) + (q[0] > 0.2 ? 0.10 : 0);               // forehead
  hair = smax(hair, Math.min(line - q[1], q[2] - (0.04 + 0.10 * Math.max(0, q[1]))), 0.06); // behind the temple it runs down to the ear
  hair = smax(hair, -0.28 - q[1], 0.05);
  if (hair < d) { d = hair; m = 1; } else if (hair < 0.04) m = 0.4;
  return [d, m];
};
const scene = (p: V): [number, number] => {
  const a = 0.52, c = Math.cos(a), s = Math.sin(a), y0 = p[1] - 0.30, x = p[0] * c - p[2] * s, z = p[0] * s + p[2] * c, t = 0.06;
  const h = head([x, y0 * Math.cos(t) - z * Math.sin(t), y0 * Math.sin(t) + z * Math.cos(t)]);
  let d = h[0], m = h[1];
  const neck = cap(p, [0, -0.40, -0.18], [0, -1.15, -0.30], 0.35, 0.40), n = smin(d, neck, 0.12);
  if (neck < d && m === 0) m = 0; d = n;
  const P: V = [Math.abs(p[0]), p[1], p[2]];
  let body = smin(cap(P, [0.10, -1.34, -0.34], [1.12, -1.66, -0.38], 0.34, 0.33), ell(p, [0, -2.0, -0.25], [1.22, 0.86, 0.56]), 0.35);
  body = smin(body, ell(p, [0, -1.30, -0.12], [0.46, 0.34, 0.42]), 0.12);
  const rx = Math.hypot(p[0], (p[2] + 0.22) * 1.05), ny = p[1] + 0.98 - 0.16 * p[2];
  body = smin(body, Math.hypot(rx - 0.44, ny) - 0.075, 0.10);                                                      // crew neck
  if (body < d) { d = body; m = 2; }
  return [d, m];
};
const render = (w: number, h: number): Uint8Array => {
  const o = new Uint8Array(w * h), key: V = [-0.62, 0.50, 0.60], rim: V = [0.93, 0.18, -0.32];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const X = ((i + 0.5) / w - 0.5) * 2.72, Y = (0.5 - (j + 0.5) / h) * 3.4 - 0.05; let z = 2.4, hit = false, m = 0;
    for (let k = 0; k < 90 && z > -2; k++) { const [d, q] = scene([X, Y, z]); if (d < 0.002) { hit = true; m = q; break; } z -= d * 0.7; }
    let v = 0.50 + 0.16 * (i / w) - 0.10 * (j / h);
    if (hit) {
      const e = 0.004, f = (a: number, b: number, c: number) => scene([X + a, Y + b, z + c])[0]; let n: V = [f(e, 0, 0) - f(-e, 0, 0), f(0, e, 0) - f(0, -e, 0), f(0, 0, e) - f(0, 0, -e)]; const L = len(...n); n = [n[0] / L, n[1] / L, n[2] / L];
      let sh = 1; for (let t = 0.05, k = 0; k < 26 && t < 2.2; k++) { const d = scene([X + key[0] * t, Y + key[1] * t, z + key[2] * t])[0]; sh = Math.min(sh, (9 * d) / t); if (sh < 0.01) break; t += Math.max(0.03, d); }
      let ao = 0; for (let k = 1; k <= 4; k++) { const t = k * 0.07; ao += (t - scene([X + n[0] * t, Y + n[1] * t, z + n[2] * t])[0]) / 2 ** k; }
      const kd = Math.max(0, n[0] * key[0] + n[1] * key[1] + n[2] * key[2]) * Math.min(1, Math.max(0, sh)), rd = Math.max(0, n[0] * rim[0] + n[1] * rim[1] + n[2] * rim[2]);
      const alb = m === 1 ? 0.17 : m === 2 ? 0.20 : m > 0 ? 0.7 : 0.98;
      v = alb * (0.09 + 1.05 * kd + 0.30 * rd * rd) * Math.max(0.25, 1 - 1.5 * ao) + (m === 1 ? 0.10 * Math.pow(kd, 3) : 0);
    }
    o[j * w + i] = Math.round(255 * Math.min(1, Math.pow(Math.max(0, v), 0.72)));
  }
  return o;
};
/** 0..255 light per cell, row by row from the top. */
export const portraitGrid = async (): Promise<Uint8Array> => {
  if (existsSync('public/portrait.jpg')) return new Uint8Array(await sharp('public/portrait.jpg').rotate().resize(COLS, ROWS, { fit: 'cover', position: 'top' }).grayscale().normalise().raw().toBuffer());
  return render(COLS, ROWS);
};
export const preview = async (file: string, w = 480): Promise<void> => { await sharp(render(w, (w * 5) / 4), { raw: { width: w, height: (w * 5) / 4, channels: 1 } }).png().toFile(file); };
