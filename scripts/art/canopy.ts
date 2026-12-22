/** Canopy: one forest, grown tree by tree from noise, then mapped, walked, and argued with. */
import { GLASS } from './glass';
import { handset } from './handset';
import { C, clamp, curve, fbm, H, INK, L, Ln, mix, noise, over, R, rng, S, save, smooth, soften, STONE, STONE3, svg, T, tw, unlin, W, embed, type Pic, type RGB } from './kit';
import { add, lens, march, norm, plus, render, scale, starts, v } from './render';

export const symbol = 'leaf', glass = GLASS.canopy;
const lerp = (a: RGB, b: RGB, t: number): RGB => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const DIM = '#565c6b', TREES = 9140;

// ─── The forest ─────────────────────────────────────────────────────────────
interface Tree { x: number; y: number; r: number; h: number; bad: boolean }
/** The beck: distance from its centre line, in pixels. */
const beck = (x: number, y: number) => Math.abs(y - (690 + 120 * Math.sin(x / 270 + 0.4) - 0.24 * (x - 400) + 26 * Math.sin(x / 71))) * 0.86;
const stand = (x: number, y: number) => {
  let h = 0.12 + 1.02 * smooth(0.27, 0.72, fbm(x / 330 + 2.2, y / 330 + 7, 11, 4));
  for (const [cx, cy, r] of [[420, 260, 74], [1180, 250, 62], [1010, 850, 88]] as const) h *= smooth(0.72, 1.15, Math.hypot((x - cx) / 1.35, y - cy) / r + 0.4 * (fbm(x / 60, y / 60, 5, 3) - 0.5));
  return h * smooth(15, 34, beck(x, y));
};
const grow = () => {
  const r = rng(9140), out: Tree[] = [], cell = 24, g = new Map<number, Tree[]>(), sick = [[1310, 560, 46], [250, 470, 30], [760, 180, 26]];
  for (let i = 0; i < 900000 && out.length < TREES; i++) {
    const x = r() * (W + 30) - 15, y = r() * (H + 30) - 15, s = stand(x, y); if (s < 0.1 || r() > s + 0.35) continue;
    const R0 = 5.4 + 9.5 * s * (0.55 + 0.6 * r()), cx = Math.floor(x / cell), cy = Math.floor(y / cell); let ok = true;
    for (let j = -1; j <= 1 && ok; j++) for (let k = -1; k <= 1 && ok; k++) for (const q of g.get((cy + j) * 1000 + cx + k) ?? []) if (Math.hypot(q.x - x, q.y - y) < (q.r + R0) * 0.5) { ok = false; break; }
    if (!ok) continue;
    const t = { x, y, r: R0, h: clamp(s * (0.8 + 0.34 * r()), 0.08, 1), bad: sick.some(([a, b, q]) => Math.hypot(x - a!, y - b!) < q! * (0.6 + 0.6 * r())) }; out.push(t);
    const k = cy * 1000 + cx; (g.get(k) ?? g.set(k, []).get(k)!).push(t);
  }
  if (out.length !== TREES) throw new Error(`Only ${out.length} trees grew`);
  return out;
};
const RAMP: [number, string][] = [[0, '#0b5a5a'], [0.18, '#0f7a5c'], [0.36, '#2b9d50'], [0.54, '#63bd44'], [0.7, '#a6d643'], [0.85, '#dcea55'], [1, '#fbf7a6']];
const ramp = (t: number): RGB => { t = clamp(t); let i = 0; while (i < RAMP.length - 2 && t > RAMP[i + 1]![0]) i++; return lerp(L(RAMP[i]![1]), L(RAMP[i + 1]![1]), (t - RAMP[i]![0]) / (RAMP[i + 1]![0] - RAMP[i]![0])); };
/** Height model → relief map, lit from the north-west with real cast shadow. */
const relief = (trees: Tree[], pale: number): Pic => {
  const h = new Float32Array(W * H), bad = new Uint8Array(W * H), d = new Uint8Array(W * H * 3);
  for (const t of trees) for (let y = Math.max(0, Math.floor(t.y - t.r)); y <= Math.min(H - 1, t.y + t.r); y++) for (let x = Math.max(0, Math.floor(t.x - t.r)); x <= Math.min(W - 1, t.x + t.r); x++) {
    const dx = x + 0.5 - t.x, dy = y + 0.5 - t.y, a = Math.atan2(dy, dx), q = Math.hypot(dx, dy) / (t.r * (0.9 + 0.12 * Math.sin(a * 5 + t.x) + 0.07 * Math.sin(a * 9 + t.y))); if (q > 1) continue;
    const k = y * W + x, e = t.h * (1 - 0.34 * q * q); if (e > h[k]!) { h[k] = e; bad[k] = t.bad ? 1 : 0; }
  }
  const Z = 24, lx = -0.6, ly = -0.62, lz = 0.5;
  for (let y = 0, k = 0; y < H; y++) for (let x = 0; x < W; x++, k++) {
    const e = h[k]!, gx = (h[k + (x < W - 1 ? 1 : 0)]! - h[k - (x ? 1 : 0)]!) * Z * 0.5, gy = (h[k + (y < H - 1 ? W : 0)]! - h[k - (y ? W : 0)]!) * Z * 0.5, l = Math.hypot(gx, gy, 1.6), nl = clamp((-gx * lx - gy * ly + 1.6 * lz) / l);
    let sh = 1; for (let s = 1.5; s < 22; s += 2) { const X = (x + lx * s) | 0, Y = (y + ly * s) | 0; if (X < 0 || Y < 0) break; const o = h[Y * W + X]! * Z - (e * Z + s * 0.62); if (o > 0) sh = Math.min(sh, 1 - clamp(o / 3)); }
    let c: RGB;
    if (e > 0.03) c = bad[k] ? lerp(L('#d2331f'), L('#ff9a4a'), e) : ramp(e);
    else { const b = beck(x, y); c = b < 11 ? lerp(L('#8fd6d8'), L('#5cb7c4'), smooth(3, 11, b)) : b < 14 ? L('#d8d3a4') : lerp(lerp(L('#c8c98a'), L('#a3b56a'), smooth(0.4, 0.65, fbm(x / 26, y / 26, 8, 3))), L('#0d5f56'), smooth(0.07, 0.2, stand(x, y))); if (b < 11) { for (let z = 0; z < 3; z++) d[k * 3 + z] = clamp(unlin(mix(c[z]!, 0.86, pale) * (0.9 + 0.12 * noise(x / 9, y / 3, 2))), 0, 255); continue; } }
    const lit = 0.46 + 0.88 * nl * (0.35 + 0.65 * sh);
    c = [c[0] * lit * 1.04, c[1] * lit, c[2] * (lit * 0.94 + 0.05)];
    if (pale) c = lerp(c, [0.9, 0.9, 0.8], pale);
    for (let z = 0; z < 3; z++) d[k * 3 + z] = clamp(unlin(c[z]!), 0, 255);
  }
  return { d, w: W, h: H };
};
const label = (x: number, y: number, s: string, size = 27, f = INK) => { const w = tw(s, size, { w: 650 }); return R(x - w / 2 - 14, y - size * 0.98, w + 28, size * 1.42, STONE, 4) + T(x, y, s, size, { w: 650, a: 'm', f }); };

export const g1 = async () => {
  const trees = grow(), im = await soften(relief(trees, 0), 1.25), bad = trees.filter((t) => t.bad && Math.hypot(t.x - 1310, t.y - 560) < 90).length;
  let s = label(420, 268, 'Hart Lawn') + label(1180, 258, 'Sawpit') + label(1010, 858, 'The Burnt Acre') + label(610, 716, 'Fennick Beck') + label(1320, 634, `${bad} trees, beetle`, 27, '#b3281a');
  // Height scale, with how many trees stand in each band
  const x = 48, y = 700, w = 330, bands = [0, 8, 16, 24, 32, 41], n = bands.slice(1).map((b, i) => trees.filter((t) => t.h * 40 >= bands[i]! && t.h * 40 < b).length), top = Math.max(...n);
  s += R(x, y, w, 252, STONE, 6) + T(x + 24, y + 46, '9,140 trees, by height', 26, { w: 700 });
  n.forEach((q, i) => { const yy = y + 78 + (4 - i) * 33, c = RAMP[Math.min(6, [1, 2, 3, 4, 5][i]!)]![1]; s += T(x + 24, yy + 19, i === 4 ? '32 to 40 m' : `${bands[i]} to ${bands[i + 1]} m`, 21) + R(x + 142, yy, (88 * q) / top, 24, c) + T(x + w - 22, yy + 19, q.toLocaleString('en-GB'), 21, { a: 'e', w: 600 }); });
  s += R(W - 48 - 262, 906, 262, 46, STONE, 4) + R(W - 292, 928, 160, 5, INK) + T(W - 68, 937, '250 m', 21, { w: 600, a: 'e' });
  await save('g1', await over(im, svg(s)), 108);
};

export const g2 = async () => {
  const trees = grow(), im = await soften(relief(trees, 0.2), 1.25), px = 250 / 160; // metres per pixel
  // The way round, kept clear of the beck but for one bridge
  const way = [[700, 936], [742, 850], [716, 772], [784, 716], [846, 640], [820, 560], [742, 520], [716, 430], [772, 340], [742, 244], [790, 168], [880, 200], [958, 268], [1046, 300], [1130, 372], [1240, 392], [1330, 470], [1312, 560], [1398, 640], [1470, 716], [1424, 800], [1310, 812], [1204, 770], [1118, 700], [1010, 690], [930, 742], [902, 830], [830, 900], [700, 936]] as [number, number][];
  const at: number[] = [4, 7, 10, 14, 16, 17, 20, 23, 26], dist = way.map((_, i) => way.slice(1, i + 1).reduce((a, p, k) => a + Math.hypot(p[0] - way[k]![0], p[1] - way[k]![1]) * px * 1.12, 0));
  const why: [string, string][] = [['T-2208', 'Sap flow down a third'], ['T-1967', 'Leans 2° more than in May'], ['T-0731', 'Beetle, third day running'], ['T-3350', 'Crown thinner than its neighbours'], ['T-4402', 'Beetle, likely'], ['T-4417', 'Beetle, likely'], ['T-5126', 'Sensor silent since Tuesday'], ['T-6084', 'Split heard in the night'], ['T-6611', 'Dry at the root']];
  let s = '';
  s += S(curve(way), STONE, 17, 'stroke-linejoin="round"') + S(curve(way), '#e2401f', 8.5, 'stroke-linejoin="round" stroke-linecap="round"');
  const [bx, by] = way[0]!; s += R(bx - 17, by - 17, 34, 34, INK, 5) + T(bx + 30, by + 34, 'Hut', 24, { w: 700, f: STONE }).replace('/>', ` stroke="${INK}" stroke-width="7" paint-order="stroke" stroke-linejoin="round"/>`);
  let t = 7.5; const start = t, dwell = 0.2, speed = 3000, hm = (v0: number) => `${Math.floor(v0)}:${String(Math.floor((v0 % 1) * 60 + 1e-6)).padStart(2, '0')}`; let prev = 0; const times: string[] = [];
  at.forEach((k, i) => { t += (dist[k]! - prev) / speed; prev = dist[k]!; times.push(hm(t)); t += dwell; const [x, y] = way[k]!; s += C(x, y, 25, STONE) + C(x, y, 21, i === 0 ? '#e2401f' : INK) + T(x, y + 9, String(i + 1), 25, { w: 740, a: 'm', f: '#fff' }); });
  const total = dist[dist.length - 1]!; t += (total - prev) / speed; const mins = Math.round((t - start) * 60);
  // The walk
  const PX = 0, PW = 596; s += R(PX, 0, PW, H, STONE) + T(48, 88, 'Today’s walk', 50, { w: 740 }) + T(48, 134, `${at.length} trees, ${(total / 1000).toFixed(1)} km, ${Math.floor(mins / 60)} h ${String(mins % 60).padStart(2, '0')} min`, 27, { f: DIM });
  why.forEach(([id, r], i) => { const y = 204 + i * 70; s += Ln(48, y - 34, PW - 40, y - 34, STONE3, 1.6) + C(66, y, 18, i === 0 ? '#e2401f' : INK) + T(66, y + 7.5, String(i + 1), 21, { w: 720, a: 'm', f: '#fff' }) + T(100, y - 4, id, 24, { w: 680 }) + T(100, y + 23, r, 21.5, { f: DIM }) + T(PW - 40, y - 4, times[i]!, 24, { w: 600, a: 'e' }); });
  s += Ln(48, 800, PW - 40, 800, STONE3, 1.6) + T(48, 846, `Back at the hut by ${hm(t)}`, 27, { w: 660 }) + T(48, 882, 'Dry until four. Wind light, from the west.', 22, { f: DIM });
  s += R(48, 908, 250, 60, '#0f7a5c', 5) + T(173, 947, 'Start walking', 25, { w: 660, a: 'm', f: '#fff' }) + R(314, 908, 242, 60, 'none', 5, `stroke="${INK}" stroke-width="2.5"`) + T(435, 947, 'Shorter walk', 25, { w: 660, a: 'm' });
  await save('g2', await over(im, svg(s)), 92);
};

/** Bark in flat light, u across and w down, in trunk widths. */
const bark = (u: number, w: number, s: number) => { const a = fbm(u * 5 + s, w * 1.1, 3, 3), q = Math.abs(noise(u * 13 + a * 5, w * 1.9 + a * 2, s) - 0.5) * 2, p = noise(u * 34 + a * 7, w * 6, s + 4); return 0.62 * smooth(0.02, 0.45, q) + 0.25 * p + 0.2 * a; };
const holes = [[-0.2, -0.02, 1], [0.04, 0.1, 0.8], [-0.1, 0.24, 1.15], [0.16, 0.34, 0.7], [-0.24, 0.45, 0.85]] as const;
export const g3 = async () => {
  // A photograph for the phone: the same bark, close
  const n = 520, m = 330, photo = render(n, m, (px, py) => { const u = (px / n - 0.5) * 0.9, w = (py / m) * 0.56 - 0.06; return trunk(u, w, 0.9); }, 1e9);
  const sw = 620, sh = 1320; let s = R(0, 0, sw, sh, STONE) + R(0, 0, sw, 236, '#0f7a5c') + T(44, 128, 'T-4417', 76, { w: 760, f: '#fff' }) + T(44, 190, 'We said beetle, 82% sure', 35, { f: '#fff' });
  s += await embed(photo, 0, 236, sw, 392) + T(44, 710, 'What is it really?', 46, { w: 740 });
  (['Woodpecker', 'Frost crack', 'Healthy', 'Not sure'] as const).forEach((l, i) => { const y = 748 + i * 104, on = i === 0; s += R(36, y, sw - 72, 90, on ? '#e2401f' : '#fffdf6', 12, on ? '' : `stroke="${INK}" stroke-width="3"`) + T(312, y + 59, l, 40, { w: 650, f: on ? '#fff' : INK }); });
  s += T(44, 1216, 'Saved here. It will send', 34, { f: DIM }) + T(44, 1260, 'when you find a signal.', 34, { f: DIM });
  const { f, shade } = await handset(s, { at: v(-0.62, -0.02, 0), yaw: 0.2, tilt: -0.12, roll: 0.09, skin: '#8d5a3e', nail: '#c99078', sleeve: '#e8a21e', body: '#2c4a44', amb: [0.34, 0.42, 0.26], sun: [1.75, 1.7, 1.2], rim: '#d9ee7a', glass: ['#3f8a5c', '#f2f7b8'] });
  const eye = v(0, 0.3, 6.6), cam = lens({ eye, at: v(0, -0.02, 0), fov: 28.8 }, W, H), key = norm(v(-0.6, 0.62, 0.66)), from = starts(f, eye, cam.ray, W, H, 3.5, 12, 0.85), r = rng(31);
  const COUNT = [22, 14, 9, 6, 3], layers = [0, 1, 2, 3, 4].map((k) => Array.from({ length: COUNT[k]! }, (_, i) => ({ x: ((i + r() * 0.9) / COUNT[k]!) * 1700 - 50, w: [7, 12, 21, 36, 62][k]! * (0.75 + 0.5 * r()), lean: (r() - 0.5) * 0.06, s: r() * 50 })));
  const FOG = [L('#eef4a0'), L('#c9e36a'), L('#86c653'), L('#43a052'), L('#1d7d57')], BARK = [L('#c5d873'), L('#8fb653'), L('#5c8b4a'), L('#3c6343'), L('#2c4a3c')];
  const forest = (px: number, py: number): RGB => {
    const gy = 690; let c = lerp(L('#fbf8c4'), L('#cfe676'), smooth(80, 620, Math.hypot(px - 520, (py - 190) * 1.2)));
    for (let k = 0; k < 5; k++) {
      const base = gy + k * k * 13 + 14 * fbm(px / (90 + k * 60), k, 3, 3);
      for (const t of layers[k]!) { const cx = t.x + (py - gy) * t.lean, w = t.w * (1 + 0.5 * smooth(base - 60, base + 10, py) * (k > 1 ? 1 : 0.3)); if (py < base && Math.abs(px - cx) < w) { const u = (px - cx) / w; c = scale(BARK[k]!, (0.82 + 0.5 * smooth(0.35, -0.95, u)) * (k > 1 ? 0.75 + 0.45 * bark(u * 0.5, py / t.w / 2, t.s) : 1)); } }
      // Leaves hanging into this layer, and what grows under it
      const lf = fbm(px / (17 + k * 11), py / (13 + k * 8), 20 + k, 4), hang = 60 + k * 22 + 150 * fbm(px / 210 + k * 3, k, 9, 2); if (py < hang + 170 * (lf - 0.5) && lf > 0.37) c = scale(lerp(FOG[k]!, FOG[Math.max(0, k - 1)]!, smooth(0.55, 0.66, lf) * 0.55), 0.62 + 0.8 * lf);
      if (py > base) { const g = fbm(px / (26 + k * 12), py / (9 + k * 5), 40 + k, 4); c = scale(lerp(FOG[k]!, L('#7a6a34'), k * 0.09), 0.7 + 0.6 * g); }
      if (k < 3) { const fr = base - (16 + k * 26) * (0.35 + 0.9 * noise(px / (15 + k * 8), k, 6)) * (0.5 + noise(px / 90, k, 8)); if (py > fr && py <= base) c = scale(FOG[k + 1]!, 0.95); }
    }
    // Shafts of sun
    const q = px * 0.86 + py * 0.5, sh0 = smooth(0.52, 0.8, noise(q / 88, 3, 5)) * smooth(760, 120, py) * 0.3; return plus(c, L('#fff6b0'), sh0);
  };
  const im = render(W, H, (px, py) => {
    const d = cam.ray(px, py), t = march(f, eye, d, from(px, py), 12, 130, 0.92); if (t < 12) return shade(add(eye, d, t), d, key);
    const cx = 1330 + (py - 500) * 0.03, w = 196 * (1 + 0.24 * smooth(780, 1000, py) + 0.05 * Math.sin(py / 140)), u = (px - cx) / w;
    if (Math.abs(u) < 1 - 0.02 * noise(py / 14, u > 0 ? 1 : 0)) return trunk(u, (py - 300) / (w * 2), 1);
    return forest(px, py);
  }, 13, 3);
  await save('g3', im, 68);
};
/** The tree itself: ridged bark, and five holes no beetle made. */
function trunk(u: number, w: number, k: number): RGB {
  const x = u * 0.5, e = 0.012, b = bark(x, w, 7), bx = bark(x + e, w, 7) - b, by = bark(x, w + e, 7) - b, round = k === 1 ? Math.sqrt(Math.max(0, 1 - u * u)) : 1;
  let lit = clamp(0.62 + bx * 1.5 + by * 0.9, 0.12, 1.5) * (k === 1 ? 0.35 + 0.75 * smooth(0.95, -0.7, u) * (0.4 + 0.6 * round) : 1.05), c = lerp(L('#4c3d2b'), L('#b39a6a'), b);
  c = lerp(c, L('#6f9a45'), 0.5 * smooth(0.52, 0.7, fbm(x * 5, w * 2.4, 12, 3)));
  for (const [hx, hy, s] of holes) {
    const dx = (x - hx * 0.8) / (0.036 * s), dy = (w - hy) / (0.05 * s), q = Math.hypot(dx, dy) + 0.16 * (noise(x * 70, w * 70, 3) - 0.5); if (q > 1.7) continue;
    if (q < 1) { c = lerp(L('#2b1c12'), L('#6b4526'), smooth(0.3, 1, q + dy * 0.35)); lit = 0.42 + 0.5 * smooth(0.2, 1, dy * 0.7 + dx * 0.3); } else { c = lerp(L('#e0b777'), c, smooth(1.15, 1.7, q)); lit = Math.max(lit, 0.85); }
  }
  return scale(c, lit * 1.25);
}
