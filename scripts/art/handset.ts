/** A phone held in one hand. The screen is any 620 × 1320 SVG drawing; the scene behind it is the caller's. */
import { clamp, fbm, L, mix, raw, smin, smooth, svg, type RGB } from './kit';
import { add, dot, fres, ggx, mul, normal, occ, plus, refl, scale, shadow, v, type V } from './render';

const lerp = (a: RGB, b: RGB, t: number): RGB => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export interface Held { at: V; yaw: number; tilt: number; roll: number; skin: string; nail: string; sleeve: string; body: string; amb: RGB; sun: RGB; rim: string; glass: [string, string] }
export const handset = async (s: string, o: Held) => {
  const sw = 620, sh0 = 1320;
  const scr = await raw(svg(s, sw, sh0)), lt = (i: number) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  // Phone space: x right, y up, z out of the glass. Turned toward the planet.
  const { yaw, tilt, roll } = o, cy = Math.cos(yaw), sy = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt), cr = Math.cos(roll), sr = Math.sin(roll), O = o.at;
  const loc = (p: V): V => { const x = p[0] - O[0], y = p[1] - O[1], z = p[2] - O[2], a = x * cy - z * sy, b = x * sy + z * cy, c = y * ct - b * st, d = y * st + b * ct; return [a * cr + c * sr, -a * sr + c * cr, d]; };
  const PW = 0.76, PHH = 1.6, slab = (x: number, y: number, z: number) => { const X = Math.abs(x) - PW + 0.17, Y = Math.abs(y) - PHH + 0.17, q = Math.hypot(Math.max(X, 0), Math.max(Y, 0)) + Math.min(Math.max(X, Y), 0) - 0.17, a = q + 0.03, b = Math.abs(z) - 0.075 + 0.03; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - 0.03; };
  const cap = (x: number, y: number, z: number, a: V, b: V, r0: number, r1: number) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)); return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - mix(r0, r1, t); };
  const FG: [V, V, V][] = [0.38, 0.0, -0.37, -0.71].map((y, i) => [v(0.62, y - 0.16, -0.36), v(0.98, y - 0.05, -0.1), v(0.71 - i * 0.012, y + 0.02, 0.17)]);
  const hand = (x: number, y: number, z: number) => {
    const bd = Math.hypot(x - 0.1, y + 1.2, z + 0.2) - 2.6; if (bd > 0.6) return bd;
    let d = cap(x, y, z, v(0.32, -0.5, -0.46), v(-0.12, -1.35, -0.5), 0.4, 0.44); d = smin(d, cap(x, y, z, v(0.05, -1.35, -0.55), v(0.12, -2.4, -0.75), 0.4, 0.36), 0.3);
    for (const [a, b, c] of FG) d = smin(d, smin(cap(x, y, z, a, b, 0.17, 0.15), cap(x, y, z, b, c, 0.15, 0.118), 0.05), 0.07);
    const th = smin(cap(x, y, z, v(-0.55, -1.35, -0.42), v(-0.93, -0.85, -0.02), 0.27, 0.19), smin(cap(x, y, z, v(-0.93, -0.85, -0.02), v(-0.56, -0.47, 0.25), 0.18, 0.15), cap(x, y, z, v(-0.56, -0.47, 0.25), v(-0.17, -0.3, 0.205), 0.15, 0.122), 0.06), 0.12);
    return smin(d, th, 0.2);
  };
  const sleeve = (x: number, y: number, z: number) => Math.max(cap(x, y, z, v(0.1, -2.05, -0.7), v(0.22, -3.6, -0.95), 0.5, 0.62) + 0.012 * Math.sin(y * 34), -(cap(x, y, z, v(0.1, -1.9, -0.68), v(0.16, -2.3, -0.75), 0.42, 0.42)));
  const f = (x: number, y: number, z: number) => { const q = loc([x, y, z]); return Math.min(slab(q[0], q[1], q[2]), hand(q[0], q[1], q[2]) * 0.92, sleeve(q[0], q[1], q[2]) * 0.9); };
  const shade = (p: V, d: V, key: V): RGB => {
    const q = loc(p), n = normal(f, p, 0.003), sh = shadow(f, add(p, n, 0.012), key, 5, 0.09), ao = occ(f, p, n, 0.35), nl = Math.max(0, dot(n, key)), am: RGB = [o.amb[0] * (1 + 0.3 * n[1]), o.amb[1] * (1 + 0.3 * n[1]), o.amb[2] * (1 + 0.2 * n[1])];
    const sl = slab(q[0], q[1], q[2]), lit = (b: RGB, k = 1): RGB => mul(b, [k * o.sun[0] * nl * sh + am[0] * (0.3 + 0.7 * ao), k * o.sun[1] * nl * sh + am[1] * (0.3 + 0.7 * ao), k * o.sun[2] * nl * sh + am[2] * (0.3 + 0.7 * ao)]);
    if (sl < 0.004) {
      const sxu = (q[0] + PW - 0.055) / (2 * (PW - 0.055)), syv = (PHH - 0.055 - q[1]) / (2 * (PHH - 0.055)), rx = Math.max(Math.abs(q[0]) - PW + 0.19, 0), ry = Math.max(Math.abs(q[1]) - PHH + 0.19, 0), F = fres(n, d, 0.05), r = refl(d, n), e = scale(lerp(L(o.glass[0]), L(o.glass[1]), smooth(-0.2, 0.9, r[0] * 0.6 + r[1] * 0.6)), 0.9);
      if (q[2] > 0.06 && Math.hypot(rx, ry) < 0.13) { const x = clamp(sxu * sw, 0, sw - 2), y = clamp(syv * sh0, 0, sh0 - 2), i = x | 0, j = y | 0, a = x - i, b = y - j; const g = (k: number) => { const m = (j * sw + i) * 4 + k; return mix(mix(lt(scr.d[m]!), lt(scr.d[m + 4]!), a), mix(lt(scr.d[m + sw * 4]!), lt(scr.d[m + sw * 4 + 4]!), a), b); }; const sd = 0.6 + 0.4 * ao; return plus(scale([g(0) * 1.12, g(1) * 1.12, g(2) * 1.12], (1 - F) * sd), e, F * 0.6); }
      return plus(lit(L(o.body), 0.8), e, F + 0.12);
    }
    if (hand(q[0], q[1], q[2]) < 0.006) {
      const nail = Math.hypot((q[0] + 0.2) / 0.12, (q[1] + 0.29) / 0.1) < 1 && q[2] > 0.27; // thumbnail
      const base = nail ? L(o.nail) : scale(L(o.skin), 0.93 + 0.14 * fbm(q[0] * 9, q[1] * 9 + q[2] * 5, 4, 3)), wrap = Math.max(0, (dot(n, key) + 0.35) / 1.35) - nl;
      let c = lit(base); c = plus(c, L('#d8452f'), 0.3 * wrap * (0.3 + 0.7 * sh) * ao); c = plus(c, [1, 0.85, 0.85], ggx(n, d, key, nail ? 0.25 : 0.42) * sh * 0.35); return plus(c, L(o.rim), 0.28 * Math.pow(1 - clamp(-dot(n, d)), 3) * ao);
    }
    return lit(scale(L(o.sleeve), 0.9 + 0.1 * Math.sin(q[1] * 34)));
  };
  return { f, shade };
};
