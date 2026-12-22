/** Overture: one measured auditorium, seen from two seats, and the five steps between a visitor and a ticket. */
import { GLASS } from './glass';
import { C, clamp, D, fbm, H, INK, L, Ln, mix, noise, over, P, png, R, rng, save, saveFlat, smin, smooth, STONE, svg, T, tw, W, type RGB } from './kit';
import { add, box, dot, lens, march, mul, norm, normal, occ, plus, render, scale, shadow, starts, v, type V } from './render';

export const symbol = 'fan', glass = GLASS.overture;
const CRIM = L('#c81f45'), WINE = L('#8f1a3c'), GOLD = L('#f2b440'), PLASTER = L('#ffd9c4'), ROSE = L('#f2788c'), SUN = L('#ffe08a'), PLUM = L('#5f1d45');

const Z0 = 4.2, PITCH = 0.98, RC = 16; // first row, row pitch, centre of the rows' curve behind the stage
const theatre = (rows: number, pillar?: [number, number]) => {
  const floor = (z: number) => -1.1 + 0.075 * Math.max(0, z - Z0);
  let id = 0, sx = 0, sy = 0; // material and seat-local position of the nearest surface
  const seats = (x: number, y: number, z: number) => {
    const r = Math.hypot(x, z + RC), k = clamp(Math.round((r - RC - Z0) / PITCH), 0, rows - 1), rk = RC + Z0 + k * PITCH, a = Math.atan2(x, z + RC), da = 0.6 / rk;
    const o = k % 2 ? 0.5 : 0, i = Math.round(a / da - o), lx = (a - (i + o) * da) * rk, lz = r - rk, ly = y - floor(z) - 0.5;
    sx = lx; sy = ly;
    // Back with a rounded top, seat below it
    const qx = Math.abs(lx) - 0.262 + 0.2, qy = ly - 0.46 + 0.2, d2 = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - 0.2, lean = lz - 0.1 * ly;
    const back = Math.hypot(Math.max(d2, 0), Math.max(Math.abs(lean) - 0.045, 0)) + Math.min(Math.max(d2, Math.abs(lean) - 0.045), 0) - 0.02;
    return Math.max(back, -ly - 0.75) * 0.86;
  };
  const arch = (x: number, y: number) => { const X = Math.abs(x), t = y - 5.1; if (t < 0) return X - 6.1; const k = Math.hypot(X / 6.1, t / 2.5); return (k * (k - 1)) / Math.max(1e-4, Math.hypot(X / 37.21, t / 6.25)); }; // distance out of the opening
  const singer = (x: number, y: number, z: number) => {
    x -= 0.75; z += 3.1; { const b = Math.max(Math.hypot(x, z) - 1.05, y - 1.95); if (b > 0.5) return b; }
    const r = Math.hypot(x, z), a = Math.atan2(z, x);
    const gown = (r - mix(0.74, 0.13, Math.pow(clamp(y / 1.12), 0.62)) - 0.03 * Math.sin(a * 11) * (1 - clamp(y / 1.1))) * 0.7, g = Math.max(gown, y - 1.12, -y);
    const torso = Math.hypot(x / 1.15, (y - 1.28) * 0.62, z) - 0.155, head = Math.hypot(x, (y - 1.68) * 0.86, z) - 0.115, neck = Math.max(r - 0.05, Math.abs(y - 1.52) - 0.1), hair = Math.hypot(x, y - 1.76, z + 0.05) - 0.12;
    const arm = (s: number) => { const ax = x * s - 0.16, ay = y - 1.42, t = clamp((ax * 0.62 + ay * 0.3) / 0.4744); return Math.hypot(ax - 0.62 * t, ay - 0.3 * t - 0.1 * Math.sin(t * 3.1) * -1, z - 0.12 * t) - 0.045 + 0.012 * t; };
    return Math.min(smin(g, torso, 0.12), head, neck, hair, arm(1), arm(-1));
  };
  const tree = (x: number, y: number, z: number, tx: number, tz: number, h: number, r: number) => {
    const c = Math.hypot(x - tx, y - h - r * 0.5, z - tz) - r, k = Math.hypot(x - tx, z - tz) - 0.3, lo = Math.max(k, y - h); if (Math.min(c, lo) > 0.4) return Math.min(c, lo) - 0.05;
    return Math.min(Math.max(Math.hypot(x - tx - 0.12 * Math.sin(y * 1.7 + tx), z - tz) - 0.09, y - h, -y), c + 0.05 * Math.sin(x * 9) * Math.sin(y * 9 + z * 7));
  };
  const trees = (x: number, y: number, z: number) => Math.min(tree(x, y, z, -3.6, -4.9, 2.2, 0.95), tree(x, y, z, 3.9, -6.2, 2.7, 1.1), tree(x, y, z, -2.3, -7.6, 1.9, 0.7)) * 0.8;
  const steps = (x: number, y: number, z: number) => Math.min(box(x + 0.4, y - 0.14, z + 6.4, 3.4, 0.14, 1.6), box(x + 0.6, y - 0.4, z + 6.9, 2.6, 0.14, 1.2), box(x + 0.8, y - 0.66, z + 7.3, 1.8, 0.14, 0.8));
  /** What stands on the stage: all that throws a shadow there. */
  const cast = (x: number, y: number, z: number) => Math.min(singer(x, y, z), trees(x, y, z), steps(x, y, z));
  const f = (x: number, y: number, z: number) => {
    let d = 1e9; const put = (e: number, i: number) => { if (e < d) { d = e; id = i; } };
    put(y - floor(z) > 1.3 ? y - floor(z) - 1.25 : z > 3.4 ? seats(x, y, z) : Math.max(3.6 - z, 0.1) * 0.8, 1);
    put(z > 2.6 ? (y - floor(z)) * 0.99 : y + 2.6, 2); // floor, falling into the pit
    put(Math.max(Math.abs(z - 2.9 + x * x * 0.012) - 0.07, y + 0.32), 3); // pit rail
    const ax = Math.abs(x);
    if (Math.abs(z + 0.4) - 1 < d) { const e = arch(x, y), fr = Math.max(-e, Math.abs(z + 0.4) - 0.5), m = Math.min(e, 1.3); // proscenium and its mouldings
      const step = 0.2 * smooth(0.22, 0.16, m) + 0.1 * smooth(0.84, 0.9, m) * smooth(1.08, 1.02, m) + 0.05 * smooth(1.12, 1.06, m); put((fr - step) * 0.62, 4); }
    if (Math.max(y, z - 1) < d) { const front = z - 0.95 + x * x * 0.022; put(Math.max(y, front), 5); } // stage
    if (Math.max(Math.abs(z + 1.35) - 0.34, 4.6 - ax) * 0.5 < d) { const X = ax, open = 5.05 - 0.9 * Math.exp(-Math.pow((y - 2.3) / 1.0, 2)) * -1 - 0.35 * smooth(3, 7, y), fold = 0.17 * Math.sin(X * 9 + 0.7 * Math.sin(y * 0.8)) + 0.07 * Math.sin(X * 21); put(Math.max(Math.abs(z + 1.35 - fold) - 0.09, open - X, y - 8, -y) * 0.5, 6); } // curtains, tied back
    if (Math.max(Math.abs(z + 1) - 0.2, 5.7 - y) * 0.5 < d) { const drop = 6.55 - 0.5 * Math.abs(Math.sin(x * 0.78)) - 0.1 * Math.abs(x) * 0.2, fold = 0.1 * Math.sin(x * 13); put(Math.max(Math.abs(z + 1.0 - fold) - 0.08, drop - y, y - 8.4) * 0.5, 7); } // valance
    put(z + 9, 8); // painted cloth
    if (z + 4.8 < d) put(steps(x, y, z), 9);
    if (z + 3.6 < d) put(trees(x, y, z), 10);
    if (z + 1.9 < d) put(singer(x, y, z), 11);
    { // side walls with two tiers of boxes
      const X = 8.7 - ax; put(X, 12); if (X - 1.2 < d) {
      const zz = z - 2.2 - 2.5 * clamp(Math.round((z - 2.2) / 2.5), 0, 3), t = y < 3.55 ? 1.75 : 5.0; put((Math.max(Math.hypot(zz, X * 0.95) - 1.06, Math.abs(y - t) - 0.42, zz * 0 - X) - 0.03) * 0.9, Math.abs(y - t) > 0.33 ? 14 : 13);
      put(Math.hypot(zz, X - 0.98, y - t - 1.15) - 0.1, 15); }
    }
    if (pillar) {
      const r = Math.hypot(x - pillar[0], z - pillar[1]);
      put((r - 0.24 + 0.014 * Math.cos(Math.atan2(z - pillar[1], x - pillar[0]) * 16) - 0.2 * smooth(2.75, 3.25, y)) * 0.6, 16);
      put(Math.max(3.35 - y, 9.8 - z) + (z > 9.8 && z < 10.3 ? 0 : 0), 17); // the balcony overhead
    }
    return d;
  };
  const cloth = (x: number, y: number): RGB => {
    const r = Math.hypot(x + 0.9, y - 3.7);
    let c = r < 1.65 ? SUN : r < 2.6 ? L('#ffc163') : r < 3.8 ? L('#ff9d78') : r < 5.2 ? L('#f7768a') : L('#dd4a78');
    const h = (o: number, a: number, s: number) => o + a * Math.sin(x * 0.55 + s) + a * 0.4 * Math.sin(x * 1.4 + s * 2);
    if (y < h(2.5, 0.35, 1)) c = L('#d2447a'); if (y < h(1.8, 0.3, 3.4)) c = L('#a53372'); if (y < h(1.15, 0.22, 5)) c = L('#7b2a66');
    return scale(c, 0.94 + 0.12 * fbm(x * 2, y * 2, 4, 3));
  };
  const spotO = v(-5.5, 9.5, 5), spotD = norm(add(v(0.75, 0.75, -3.1), spotO, -1));
  const shade = (p: V, d: V, dimHouse = 1): RGB => {
    f(p[0], p[1], p[2]); const m = id, lx = sx, ly = sy; let n = normal(f, p, 0.004); if (dot(n, d) > 0) n = scale(n, -1) as V;
    const [x, y, z] = p, ao = m === 16 ? 0.92 : occ(f, p, n, 0.5);
    let b: RGB = PLASTER, sheen = 0;
    if (m === 1) { const rim = Math.min(0.282 - Math.abs(lx), 0.48 - ly); b = ly > 0.3 && Math.hypot(Math.max(0, Math.abs(lx) - 0.082), Math.max(0, ly - 0.28)) > 0.172 || rim < 0.022 ? scale(GOLD, 0.86) : scale(CRIM, 0.72 + 0.5 * noise(x * 40, y * 30 + z * 20, 3)); sheen = 0.5; }
    else if (m === 2) b = scale(WINE, 0.7 + 0.3 * noise(x * 9, z * 9, 2)); else if (m === 3) b = GOLD;
    else if (m === 4) { const e = arch(x, y); b = e < 0.3 || (e > 0.86 && e < 1.08) ? scale(GOLD, 1.05) : e < 0.86 ? scale(PLASTER, 0.9 + 0.14 * Math.sin(Math.atan2(y - 3, x) * 60)) : L('#d98f86'); }
    else if (m === 5) b = scale(L('#b9775a'), (Math.abs(((x * 2.6) % 1 + 1) % 1 - 0.5) > 0.47 ? 0.6 : 1) * (0.8 + 0.3 * noise(Math.floor(x * 2.6) * 7, z * 0.7, 3)));
    else if (m === 6 || m === 7) { const hem = m === 7 ? 0 : smooth(0.35, 0.3, y); b = hem > 0.5 ? GOLD : scale(CRIM, 1.05); sheen = 0.35; if (m === 7) { const dr = 6.55 - 0.5 * Math.abs(Math.sin(x * 0.78)) - 0.02 * Math.abs(x); if (y < dr + 0.16) b = GOLD; } }
    else if (m === 8) return scale(cloth(x, y), 1.0); else if (m === 9) b = L('#ffd9cf');
    else if (m === 10) b = Math.min(Math.hypot(x + 3.6, y - 2.675, z + 4.9) - 0.95, Math.hypot(x - 3.9, y - 3.25, z + 6.2) - 1.1, Math.hypot(x + 2.3, y - 2.25, z + 7.6) - 0.7) > 0.075 ? L('#8b4456') : scale(L('#ff8fa0'), 0.8 + 0.5 * noise(x * 5, y * 5 + z * 3, 5));
    else if (m === 11) b = y > 1.7 && z < -3.06 ? L('#6b2c22') : y > 1.4 ? L('#e8a583') : scale(SUN, 1.0);
    else if (m === 12) b = L('#c0566a'); else if (m === 13) b = Math.abs(((z * 2.4) % 1 + 1) % 1 - 0.5) > 0.44 ? GOLD : PLASTER; else if (m === 14) b = GOLD;
    else if (m === 15) return [2.2, 1.7, 1.0]; else if (m === 16) b = scale(L('#ffdcc6'), (1.0 + 0.1 * noise(x * 20, y * 20, 6)) * (pillar ? 1 - 0.42 * smooth(-0.1, 1, Math.cos(Math.atan2(z - pillar[1], x - pillar[0]) * 16)) : 1)); else if (m === 17) b = L('#8e2f48');
    let c: RGB = [0, 0, 0];
    // Stage wash, from the lamps above the arch
    const on = z < 0.9;
    { const o = v(0, on ? 7.4 : 4.6, on ? 0.6 : -3.2), l0 = add(o, p, -1), dd = dot(l0, l0), l = norm(l0), nl = m === 1 || m === 6 ? Math.max(0, dot(n, l)) * 0.85 + 0.12 : Math.max(0, dot(n, l)); if (nl > 0) { const s = on ? shadow(cast, add(p, n, 0.03), l, 6, 0.14, 0.06) : z > 3 ? 1 : 0.8; c = plus(c, mul(b, [1, 0.8, 0.66]), (nl * s * (on ? 34 : 52)) / (dd + 8)); } }
    // Follow spot
    if (z < 1.2) { const l0 = add(spotO, p, -1), l = norm(l0), cs = -dot(l, spotD), k = smooth(Math.cos(0.098), Math.cos(0.084), cs), nl = Math.max(0, dot(n, l)); if (k > 0 && nl > 0) c = plus(c, mul(b, [1, 0.96, 0.84]), 2.3 * k * nl * shadow(cast, add(p, n, 0.02), l, 5, 0.02, 0.04)); }
    // House: box lamps and what comes back off the walls
    { const w = z > 0 ? 1 : 0.6, amb = (0.4 + 0.16 * (0.5 + 0.5 * n[1]) + 0.08 * Math.abs(n[0])) * w * (0.35 + 0.65 * ao) * dimHouse * (m === 16 ? 1.6 : m === 4 ? 1.35 : 1); c = plus(c, mul(b, [1.08, 0.86, 0.84]), amb); }
    if (m === 12 || m === 13 || m === 14) { const zz = z - 2.2 - 2.5 * clamp(Math.round((z - 2.2) / 2.5), 0, 3), t2 = y < 3.55 ? 2.9 : 6.15, dd = zz * zz + (y - t2) * (y - t2); c = plus(c, mul(b, [1, 0.72, 0.42]), (0.5 / (dd + 0.35)) * dimHouse); }
    if (sheen) c = plus(c, mul(ROSE, [1, 0.8, 0.7]), sheen * 0.32 * Math.pow(1 - clamp(-dot(n, d)), 3) * ao);
    return c;
  };
  /** The beam, where it crosses the ray before the ray lands. */
  const beam = (o: V, d: V, t: number) => { let s = 0; const N = 22, a = 2, b = Math.min(t, 18); for (let i = 0; i < N; i++) { const q = add(o, d, a + ((b - a) * (i + 0.5)) / N), l = add(q, spotO, -1), r = Math.hypot(l[0], l[1], l[2]), cs = dot(l, spotD) / r; s += (smooth(Math.cos(0.1), Math.cos(0.082), cs) * (b - a)) / N / (1 + r * 0.1); } return s * 0.05; };
  return { f, shade, beam, floor };
};
const view = (rows: number, eye: V, at: V, fov: number, pillar?: [number, number]) => {
  const th = theatre(rows, pillar), cam = lens({ eye, at, fov }, W, H), from = starts(th.f, eye, cam.ray, W, H, 0.3, 40, 0.8);
  return { cam, im: render(W, H, (x, y) => { const d = cam.ray(x, y), t = march(th.f, eye, d, from(x, y), 40, 150, 0.85), c = t >= 40 ? PLUM : th.shade(add(eye, d, t), d); return plus(c, [1, 0.86, 0.66], th.beam(eye, d, t)); }, 12, 3) };
};

const chip = (x: number, y: number, a: string, b: string, price: string) => {
  const w = Math.max(tw(a, 40, { w: 720 }), tw(b, 24)) + tw(price, 40, { w: 720 }) + 110;
  return R(x, y, w, 118, STONE, 6) + T(x + 30, y + 54, a, 40, { w: 720 }) + T(x + 30, y + 92, b, 24, { f: '#565c6b' }) + T(x + w - 30, y + 54, price, 40, { w: 720, a: 'e', f: '#b51640' });
};
/** The seat you are in, on a small plan of the house. */
const plan = (x: number, y: number, rows: number, me: [number, number]) => {
  let s = R(x, y, 300, 232, STONE, 6) + D(`M${x + 80} ${y + 40}L${x + 220} ${y + 40}L${x + 232} ${y + 22}L${x + 68} ${y + 22}Z`, '#ffc53a');
  for (let k = 0; k < rows; k++) { const r = 118 + k * (152 / rows), n = 13 + Math.round(k * 0.5); for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * (14.6 / r), px = x + 150 + r * Math.sin(a), py = y - 58 + r * Math.cos(a); s += C(px, py, 3.7, k === me[0] && i === me[1] ? '#b51640' : '#e3a7ae'); if (k === me[0] && i === me[1]) s += C(px, py, 9, 'none', 'stroke="#b51640" stroke-width="3"'); } }
  return s;
};
export const g1 = async () => {
  const { im } = view(5, v(0.55, 0.42, Z0 + 5 * PITCH + 0.35), v(0.1, 2.75, -3), 47);
  await save('g1', await over(im, svg(chip(48, H - 166, 'Row F, seat 14', 'Clear view, 9 metres from the stage', '£48') + plan(W - 348, H - 280, 14, [5, 9]))), 60);
};
export const g2 = async () => {
  const eye = v(-3.9, 1.42, Z0 + 12.4 * PITCH), { im } = view(12, eye, v(-0.6, 2.25, -3), 33, [-3.15, 12.1]);
  await save('g2', await over(im, svg(chip(W - 48 - 760, H - 166, 'Row N, seat 6', 'The pillar hides part of the stage. The sound is perfect.', '£14'))), 58);
};

export const g3 = async () => {
  const cols = ['#f1ece2', '#ffd3cf', '#ff9dab', '#c81f45', '#ffc53a'], w = W / 5, dim = '#5a4a55';
  let s = '', free = 0;
  const heads = ['Pick a night', 'Sit down', 'Who is coming', 'Pay', 'Go'];
  for (let i = 0; i < 5; i++) { const f = i === 3 ? '#fff' : INK; s += R(i * w, 0, w + 1, H, cols[i]!) + T(i * w + 30, 118, String(i + 1), 84, { w: 800, f }) + T(i * w + 30, 178, heads[i]!, 33, { w: 700, f }); }
  { // 1. December 2024 starts on a Sunday; weeks run Monday to Sunday
    const x = 30, y = 262, c = (w - 60) / 7, on = new Set([5, 7, 10, 12, 14, 17, 19, 21]);
    s += T(x, y - 22, 'December 2024', 23, { w: 600 }); 'MTWTFSS'.split('').forEach((d, i) => (s += T(x + c * (i + 0.5), y + 22, d, 20, { a: 'm', f: dim })));
    for (let d = 1; d <= 31; d++) { const k = d + 5, cx = x + c * ((k % 7) + 0.5), cy = y + 60 + Math.floor(k / 7) * 46, sel = d === 14; if (on.has(d)) s += C(cx, cy - 7, 18, sel ? '#b51640' : '#ffb3bb'); s += T(cx, cy, String(d), 20, { a: 'm', w: on.has(d) ? 700 : 420, f: sel ? '#fff' : on.has(d) ? INK : '#8b8579' }); }
    s += T(x, 640, 'The Glass Orchard', 26, { w: 700 }) + P(x, 676, 'Saturday 14 December, 7.30 pm. Two hours forty, with one interval.', 21, w - 60, 1.4, { f: dim });
  }
  { // 2. The plan
    const x = w + w / 2, r = rng(12); s += D(`M${x - 84} 262L${x + 84} 262L${x + 104} 236L${x - 104} 236Z`, '#ffc53a') + T(x, 257, 'Stage', 20, { a: 'm', w: 600 });
    'ABCDEFGHJKLMN'.split('').forEach((l, k) => { const n = 11 + Math.floor(k / 3) * 1, R0 = 300 + k * 24.5; for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * (19.4 / R0), px = x + 8 + R0 * Math.sin(a), py = 20 + R0 * Math.cos(a) - 14, me = k === 5 && (i === 6 || i === 7), gone = r() < 0.42; if (!gone && !me) free++; s += C(px, py, me ? 9.5 : 7, me ? '#b51640' : gone ? '#f0b6b6' : '#ef6d83'); } if (k % 2 === 1 || k === 0) s += T(w + 14, 20 + R0 * Math.cos((5.5 * 19.4) / R0) - 4, l, 20, { f: dim }); });
    s += T(w + 30, 712, 'Row F, 14 and 15', 26, { w: 700 }) + P(w + 30, 748, 'A clear view of the whole stage.', 21, w - 60, 1.4, { f: dim }) + T(w + 30, 846, '£48 each', 23, { w: 600, f: '#b51640' });
  }
  { // 3. People
    const x = 2 * w + 30, X = 3 * w - 30, row = (y: number, a: string, b: string, n: string) => T(x, y, a, 25, { w: 650 }) + T(x, y + 32, b, 21, { f: '#6a2338' }) + R(X - 116, y - 24, 116, 54, '#fff', 5) + T(X - 58, y + 12, n, 27, { a: 'm', w: 700 }) + R(X - 104, y + 1.5, 15, 3.5, INK) + R(X - 27, y + 1.5, 15, 3.5, INK) + R(X - 21.2, y - 4.3, 3.5, 15, INK);
    s += row(270, 'Adult', '£48.00', '1') + row(376, 'Under 26', '£24.00', '1') + row(482, 'Programme', '£6.00', '1') + row(588, 'Interval tea', '£4.50', '2');
    s += Ln(x, 650, X, 650, INK, 2) + T(x, 694, 'Access', 25, { w: 650 }) + P(x, 728, 'Step-free to Row F from the Marrow Street door. A guide dog has the aisle.', 21, w - 60, 1.4, { f: '#6a2338' });
  }
  { // 4. Money, in one column that adds up: 48 + 24 + 6 + 9 = 87
    const x = 3 * w + 30, X = 4 * w - 30, f = '#fff', li = (y: number, a: string, b: string) => T(x, y, a, 23, { f }) + T(X, y, b, 23, { f, a: 'e', w: 600 });
    s += li(272, 'Adult', '£48.00') + li(312, 'Under 26', '£24.00') + li(352, 'Programme', '£6.00') + li(392, 'Interval tea, 2', '£9.00') + li(432, 'Booking fee', 'None') + Ln(x, 456, X, 456, '#fff', 2) + T(x, 506, 'Total', 28, { f, w: 700 }) + T(X, 508, '£87.00', 40, { f, a: 'e', w: 760 });
    s += R(x, 556, w - 60, 78, '#fff', 5) + T(x + (w - 60) / 2, 605, 'Pay £87.00', 28, { a: 'm', w: 700, f: '#b51640' });
    s += P(x, 688, 'Change your mind until noon on the day. We keep nothing.', 21, w - 60, 1.4, { f }) + T(x, 846, 'Held for 9 min 40 s', 23, { f, w: 600 });
  }
  { // 5. The ticket
    const x = 4 * w + 30, tw0 = w - 60, r = rng(88); let holes = ''; for (let i = 0; i < 9; i++) holes += C(x + 14.4 + i * 28.9, 640, 7, cols[4]!);
    s += R(x, 236, tw0, 610, STONE, 8) + R(x, 236, tw0, 166, '#c81f45', 8) + R(x, 380, tw0, 22, '#c81f45');
    // the fan, folded into the ticket head
    for (let i = 0; i < 9; i++) { const a = Math.PI * (0.05 + i * 0.1), b = a + Math.PI * 0.085, q = (t: number, R1: number) => `${(x + tw0 / 2 + R1 * Math.cos(t)).toFixed(1)} ${(388 - R1 * Math.sin(t)).toFixed(1)}`; s += D(`M${q(a, 34)}L${q(a, 126)}L${q((a + b) / 2, 134)}L${q(b, 126)}L${q(b, 34)}Z`, i % 2 ? '#ff9dab' : '#ffd3cf'); }
    s += T(x + 20, 446, 'The Glass Orchard', 25, { w: 720 }) + T(x + 20, 482, 'Sat 14 Dec, 7.30 pm', 22, { f: dim }) + T(x + 20, 556, 'F 14', 50, { w: 800 }) + T(x + tw0 - 20, 556, 'F 15', 50, { w: 800, a: 'e' }) + T(x + 20, 598, 'Doors 6.45 pm', 20, { f: dim }) + holes;
    const N = 21, q = 7, ox = Math.round(x + (tw0 - N * q) / 2), oy = 664; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const c = (a: number, b: number) => { const X = Math.max(Math.abs(i - a), Math.abs(j - b)); return X <= 3 ? (X === 2 ? 0 : 1) : X === 4 ? 0 : -1; }; const z = [c(3, 3), c(17, 3), c(3, 17)].find((e) => e >= 0); if (z === 1 || (z === undefined && r() < 0.48)) s += R(ox + i * q, oy + j * q, q, q, INK, 0, 'shape-rendering="crispEdges"'); }
  }
  s += T(30, 846, `${free} seats left`, 23, { w: 600, f: '#b51640' });
  // The way through, and where this visitor is
  for (let i = 0; i < 5; i++) { const f = i === 3 ? '#fff' : INK; s += T(i * w + 30, 940, ['Changed in one tap', 'Chosen from the view', 'Two people', 'Secure page', 'Sent to your phone'][i]!, 21, { f, w: 550 }) + R(i * w + 30, 896, w - 60, 8, f, 4, i < 4 ? '' : 'opacity=".25"'); }
  await saveFlat('g3', png(svg(s)));
};
