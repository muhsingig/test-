/** Plumb: one building, one set of findings. The drawing, the tablet and the report all read from the same record. */
import { GLASS } from './glass';
import { C, clamp, D, embed, fbm, H, hash, INK, L, Ln, mix, noise, P, png, R, raw, S, save, smin, smooth, STONE, STONE3, svg, T, tw, W, type RGB } from './kit';
import { add, box, dot, fres, ggx, lens, march, mul, norm, normal, occ, plus, refl, render, scale, shadow, starts, v, type V } from './render';

export const symbol = 'plumb', glass = GLASS.plumb;
const lerp = (a: RGB, b: RGB, t: number): RGB => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const OR = '#f26a1b', BR = '#c43f22', ST = '#2f78c4', DIM = '#565c6b';

// ─── The record ─────────────────────────────────────────────────────────────
/** 14 Tanner Row, first floor, in metres. Outside 15.6 × 9.6, walls 0.45. */
const GX = [0, 4.8, 9.6, 15.6], GY = [0, 5.4, 9.6];
interface Find { n: number; x: number; y: number; what: string; room: string; size: string; act: 1 | 2 | 3 }
const FINDS: Find[] = [
  { n: 1, x: 0.22, y: 2.7, what: 'Damp, below the gutter', room: 'Bedroom 1', size: '0.8 m²', act: 2 },
  { n: 2, x: 4.8, y: 1.3, what: 'Plaster loose at the head', room: 'Bedroom 1', size: '0.3 m²', act: 3 },
  { n: 3, x: 7.2, y: 0.22, what: 'Sash cord broken', room: 'Bedroom 2', size: '1 of 2', act: 3 },
  { n: 4, x: 15.38, y: 3.9, what: 'Stepped crack in the brick', room: 'Studio', size: '5 mm', act: 1 },
  { n: 5, x: 12.3, y: 5.4, what: 'Lintel, bearing too short', room: 'Studio', size: '85 mm', act: 1 },
  { n: 6, x: 2.4, y: 9.38, what: 'Sill rotten at one end', room: 'Bathroom', size: '240 mm', act: 2 },
  { n: 7, x: 7.6, y: 7.4, what: 'Third tread moves', room: 'Stair', size: '4 mm', act: 2 },
];
const ACT = { 1: ['This week', BR], 2: ['This quarter', OR], 3: ['When convenient', ST] } as const;

/** The plan as SVG at k pixels to the metre. */
const plan = (ox: number, oy: number, k: number, sel: number, detail = true) => {
  const X = (m: number) => ox + m * k, Y = (m: number) => oy + m * k, w = 0.45, i = 0.14; let s = '';
  const wall = (a: number, b: number, c: number, d: number) => R(X(a), Y(b), (c - a) * k, (d - b) * k, INK), gap = (a: number, b: number, c: number, d: number) => R(X(a), Y(b), (c - a) * k, (d - b) * k, STONE);
  s += R(X(0), Y(0), 15.6 * k, 9.6 * k, '#fffaf0');
  // Floor: boards in the studio, tiles in the bathroom
  if (detail) { for (let y = 0.45; y < 5.4; y += 0.3) s += Ln(X(9.7), Y(y), X(15.15), Y(y), '#eadcc3', 1.3); for (let x = 0.45; x < 4.8; x += 0.4) s += Ln(X(x), Y(5.5), X(x), Y(9.15), '#d9e6ee', 1.3); for (let y = 5.5; y < 9.2; y += 0.4) s += Ln(X(0.45), Y(y), X(4.75), Y(y), '#d9e6ee', 1.3); }
  s += wall(0, 0, 15.6, w) + wall(0, 9.6 - w, 15.6, 9.6) + wall(0, 0, w, 9.6) + wall(15.6 - w, 0, 15.6, 9.6);
  s += wall(0, 5.4 - i / 2, 15.6, 5.4 + i / 2) + wall(4.8 - i / 2, 0, 4.8 + i / 2, 9.6) + wall(9.6 - i / 2, 0, 9.6 + i / 2, 9.6);
  const win = (a: number, b: number, len: number, hz: boolean) => (hz ? gap(a, b, a + len, b + w) + Ln(X(a), Y(b) + 1.5, X(a + len), Y(b) + 1.5, INK, 3) + Ln(X(a), Y(b + w) - 1.5, X(a + len), Y(b + w) - 1.5, INK, 3) + Ln(X(a), Y(b + w / 2), X(a + len), Y(b + w / 2), ST, 4) : gap(a, b, a + w, b + len) + Ln(X(a) + 1.5, Y(b), X(a) + 1.5, Y(b + len), INK, 3) + Ln(X(a + w) - 1.5, Y(b), X(a + w) - 1.5, Y(b + len), INK, 3) + Ln(X(a + w / 2), Y(b), X(a + w / 2), Y(b + len), ST, 4));
  s += win(1.6, 0, 1.6, true) + win(6.4, 0, 1.6, true) + win(10.6, 0, 1.4, true) + win(13, 0, 1.4, true) + win(1.7, 9.15, 1.3, true) + win(11.4, 9.15, 2.4, true) + win(15.15, 1.4, 1.6, false) + win(15.15, 6.6, 1.5, false);
  // Doors: leaf and swing
  const door = (hx: number, hy: number, len: number, a0: number, dir: 1 | -1, vert: boolean) => { const g = vert ? gap(hx - 0.1, Math.min(hy, hy + dir * len), hx + 0.1, Math.max(hy, hy + dir * len)) : gap(Math.min(hx, hx + dir * len), hy - 0.1, Math.max(hx, hx + dir * len), hy + 0.1), ex = hx + Math.cos(a0) * len, ey = hy + Math.sin(a0) * len, fx = vert ? hx : hx + dir * len, fy = vert ? hy + dir * len : hy, cr = (ex - hx) * (fy - hy) - (ey - hy) * (fx - hx) > 0 ? 1 : 0; return g + Ln(X(hx), Y(hy), X(ex), Y(ey), INK, 4) + S(`M${X(ex)} ${Y(ey)}A${len * k} ${len * k} 0 0 ${cr} ${X(fx)} ${Y(fy)}`, INK, 1.6, 'opacity=".6"'); };
  s += door(5.2, 5.4, 0.85, -Math.PI / 2, 1, false) + door(4.4, 5.4, 0.85, -Math.PI / 2, -1, false) + door(4.8, 6.0, 0.8, Math.PI, 1, true) + door(9.6, 5.9, 0.9, 0, 1, true) + door(11.8, 5.4, 1.0, -Math.PI / 2, 1, false);
  // Stair
  for (let q = 0; q < 11; q++) s += Ln(X(6.3 + q * 0.25), Y(6.9), X(6.3 + q * 0.25), Y(9.15), INK, 1.8); s += R(X(6.3), Y(6.9), 2.75 * k, 0.05 * k, INK) + S(`M${X(6.4)} ${Y(8.02)}H${X(8.85)}m-9 -7l10 7l-10 7`, INK, 2.2);
  if (detail) { // bath, basin, bed heads: enough to know the rooms
    s += R(X(0.6), Y(7.3), 0.75 * k, 1.7 * k, STONE, 12, `stroke="${INK}" stroke-width="2"`) + R(X(3.6), Y(8.55), 0.9 * k, 0.5 * k, STONE, 9, `stroke="${INK}" stroke-width="2"`) + R(X(12.6), Y(6.6), 1.6 * k, 0.8 * k, 'none', 3, `stroke="${INK}" stroke-width="2"`);
    const m2 = (a: number, b: number) => `${(a * b).toFixed(1)} m²`, room = (x: number, y: number, a: string, b: string) => T(X(x), Y(y), a, 24, { w: 660, a: 'm' }) + T(X(x), Y(y) + 27, b, 20, { a: 'm', f: DIM });
    s += room(2.62, 3.3, 'Bedroom 1', m2(4.28, 4.88)) + room(7.2, 3.3, 'Bedroom 2', m2(4.66, 4.88)) + room(12.0, 2.7, 'Studio', m2(5.48, 4.88)) + room(2.75, 6.5, 'Bathroom', m2(4.28, 3.68)) + room(7.9, 6.2, 'Landing', '') + room(12.4, 8.2, 'Kitchen', m2(5.48, 3.68));
    // Grid bubbles and dimension strings: 4.8 + 4.8 + 6.0 = 15.6, 5.4 + 4.2 = 9.6
    GX.forEach((g, q) => (s += Ln(X(g), Y(-0.15), X(g), Y(-0.78), INK, 1.6) + C(X(g), Y(-1.1), 20, STONE, `stroke="${INK}" stroke-width="2.2"`) + T(X(g), Y(-1.1) + 8, 'ABCD'[q]!, 22, { w: 660, a: 'm' }))); GY.forEach((g, q) => (s += Ln(X(-0.15), Y(g), X(-0.7), Y(g), INK, 1.6) + C(X(-1.02), Y(g), 20, STONE, `stroke="${INK}" stroke-width="2.2"`) + T(X(-1.02), Y(g) + 8, String(q + 1), 22, { w: 660, a: 'm' })));
    const dim = (a: number, b: number) => Ln(X(a), Y(10.05), X(b), Y(10.05), INK, 1.8) + [a, b].map((q) => Ln(X(q) - 7, Y(10.05) + 7, X(q) + 7, Y(10.05) - 7, INK, 3)).join('') + R(X((a + b) / 2) - 34, Y(10.05) - 14, 68, 28, STONE) + T(X((a + b) / 2), Y(10.05) + 7, (b - a).toFixed(1), 21, { a: 'm' });
    s += dim(0, 4.8) + dim(4.8, 9.6) + dim(9.6, 15.6);
  }
  const r = detail ? 21 : Math.max(9, k * 0.5);
  for (const f of FINDS) { const on = f.n === sel, q = on ? r * 1.35 : r, x = X(f.x), y = Y(f.y), c = ACT[f.act][1]; s += D(`M${x} ${y}L${x - q * 0.72} ${y - q * 1.35}A${q} ${q} 0 1 1 ${x + q * 0.72} ${y - q * 1.35}Z`, c, `stroke="${STONE}" stroke-width="${detail ? 3.5 : 2}"`) + T(x, y - q * 1.62, String(f.n), q * 1.16, { w: 760, a: 'm', f: '#fff' }); }
  return s;
};

/** Photograph of finding 4: a wall of old brick with a crack stepping down its joints. Crops by u, w in bricks. */
const JOG = [0, 0, 1, 1, 2, 1, 2, 2, 3, 3, 4, 3, 4, 5, 5, 6];
const wallPic = (w: number, h: number, bx: number, by: number, seed = 0) => render(w, h, (px, py) => {
  const u = (px / w) * bx, q = (py / h) * by, wob = (fbm(u * 1.5, q * 1.5, 3, 3) - 0.5) * 0.09, row = Math.floor(q + wob), v0 = q + wob - row, off = row % 2 ? 0.5 : 0, uu = u + wob * 0.6 + off, col = Math.floor(uu), a = uu - col;
  const ed = 0.05, ex = Math.min(a, 1 - a) * 2.6, ey = Math.min(v0, 1 - v0), e = Math.min(ex, ey) + 0.05 * (noise(u * 9, q * 9, 5) - 0.5), id = hash(col, row, 3 + seed), tex = fbm(u * 7, q * 7, 6, 5), grit = noise(px / 1.6, py / 1.6, 8);
  let c = lerp(lerp(L('#b8482c'), L('#8c3324'), id), lerp(L('#cf7146'), L('#7a2f2a'), hash(col, row, 9 + seed)), 0.4 + 0.5 * (tex - 0.5)); c = scale(c, 0.78 + 0.46 * tex + 0.1 * (grit - 0.5)); if (id > 0.86) c = lerp(c, L('#5b3a3c'), 0.55);
  let lit = 1 - 0.32 * smooth(ed + 0.07, ed, e) * (v0 > 0.5 || a > 0.5 ? 1 : -0.5);
  if (e < ed) { c = scale(L('#cbbda3'), 0.74 + 0.36 * fbm(u * 14, q * 14, 7, 4)); lit = v0 < 0.5 ? 0.72 : 0.94; }
  // The crack: along the bed joint, then down the perpend, once per course
  let d = 9; for (let r = 0; r < by + 1; r++) { const o = r % 2 ? 0.5 : 0, x0 = 1.0 + JOG[r % 16]! * 0.5 + (r % 2 ? 0 : 0), xa = Math.round(x0 + o) - o, o1 = (r + 1) % 2 ? 0.5 : 0, xb = Math.round(1.0 + JOG[(r + 1) % 16]! * 0.5 + o1) - o1, jit = 0.03 * (noise(q * 7, r, 4) - 0.5), jy = 0.06 * (noise(u * 6, r, 2) - 0.5);
    if (q > r - 0.02 && q < r + 1.02) d = Math.min(d, Math.abs(u - xa - jit) * 2.6); if (u > Math.min(xa, xb) - 0.015 && u < Math.max(xa, xb) + 0.015) d = Math.min(d, Math.abs(q - r - 1 - jy)); }
  const wd = 0.019 + 0.016 * smooth(by, 0, q) + 0.01 * noise(u * 8, q * 8, 11); if (d < wd) { c = L('#1c1210'); lit = 1; } else if (d < wd + 0.05) lit *= mix(1.25, 1, (d - wd) / 0.05);
  return scale(c, lit * (1.12 - 0.3 * (px / w) - 0.16 * (py / h)) * 1.25);
}, 1e9);
const card = (x: number, y: number, k: number) => { let s = `<g transform="translate(${x} ${y}) rotate(-5) scale(${k})">` + R(0, 0, 300, 74, '#fffdf6', 3) + R(0, 0, 300, 9, OR); for (let i = 0; i <= 28; i++) s += R(10 + i * 10, 74 - (i % 5 ? 14 : 24), 2, i % 5 ? 14 : 24, INK); return s + T(12, 42, '5 mm', 27, { w: 720 }) + T(288, 42, 'Finding 4', 21, { a: 'e' }) + '</g>'; };

export const g1 = async () => {
  const k = 57, ox = 110, oy = 246, PX = 1046; let s = R(0, 0, W, H, STONE);
  s += T(48, 78, '14 Tanner Row, first floor', 40, { w: 740 }) + T(48, 114, `Inspected Tuesday 8 October 2024. ${FINDS.length} findings.`, 24, { f: DIM }) + plan(ox, oy, k, 4);
  let kx = 48; for (const q of [1, 2, 3] as const) { const l = `${ACT[q][0]}, ${FINDS.filter((f) => f.act === q).length}`; s += C(kx + 11, 928, 11, ACT[q][1]) + T(kx + 32, 936, l, 24, { w: 560 }); kx += 32 + tw(l, 24, { w: 560 }) + 44; }
  // Finding 4, joined to its pin
  const px = ox + 15.38 * k, py = oy + 3.9 * k; s += R(PX, 0, W - PX, H, '#fffaf0') + Ln(px + 24, py - 45, PX + 2, py - 45, BR, 5) + R(PX, 0, 8, H, BR);
  const w = W - PX - 8, ph = 520; s += await embed(wallPic(w, ph, 4.4, 7.2), PX + 8, 0, w, ph) + card(PX + 222, 392, 0.98);
  const x = PX + 48, r = W - 44; s += T(x, 590, 'Stepped crack in the brick', 35, { w: 740 }) + P(x, 634, 'Follows the mortar from the window head to the floor. Clean edges, so it is recent. Nothing on the inside face.', 25, r - x, 1.4, { f: '#333a4c' });
  const row = (y: number, a: string, b: string) => Ln(x, y - 33, r, y - 33, STONE3, 1.8) + T(x, y, a, 24, { f: DIM }) + T(r, y, b, 24, { a: 'e', w: 640 });
  s += row(798, 'Widest', '5 mm, was 5 mm in March') + row(846, 'Where', 'Studio, 3.9 m from grid 1') + row(894, 'Photographs', '4, all pinned here') + row(942, 'Do', 'Tell-tale gauge this week');
  await save('g1', png(svg(s)), 58);
};

export const g2 = async () => {
  // The whole interface: four controls the size of a gloved thumb, wet.
  const sw = 1280, sh = 860, ic = { photo: (x: number, y: number) => R(x - 78, y - 48, 156, 108, '#fff', 14) + R(x - 34, y - 68, 68, 30, '#fff', 8) + C(x, y + 6, 37, OR) + C(x, y + 6, 21, '#fff'), note: (x: number, y: number) => R(x - 62, y - 66, 124, 132, INK, 10) + [0, 1, 2].map((i) => R(x - 40, y - 36 + i * 32, i === 2 ? 48 : 80, 11, '#ffd447', 5)).join(''), size: (x: number, y: number) => R(x - 92, y - 34, 184, 68, '#fff', 8) + [0, 1, 2, 3, 4, 5, 6].map((i) => R(x - 72 + i * 23, y - 34, 8, i % 2 ? 24 : 40, ST)).join(''), next: (x: number, y: number) => S(`M${x - 70} ${y}H${x + 60}M${x + 12} ${y - 52}L${x + 64} ${y}L${x + 12} ${y + 52}`, '#fff', 25, 'stroke-linecap="round" stroke-linejoin="round"') };
  let s = R(0, 0, sw, sh, INK); const b = (x: number, y: number, c: string, l: string, sub: string, f: string, i: string) => R(x, y, 614, 356, c, 18) + i + T(x + 36, y + 84, l, 60, { w: 760, f }) + T(x + 38, y + 132, sub, 34, { f, w: 520 });
  s += T(32, 72, 'Studio, east wall', 46, { w: 720, f: '#fff' }) + T(sw - 32, 72, '4 of 6 rooms', 40, { a: 'e', f: '#ffcf9f' });
  s += b(18, 112, OR, 'Photograph', 'pins itself here', '#fff', ic.photo(516, 340)) + b(648, 112, '#ffd447', 'Note', 'speak or type', INK, ic.note(1160, 356)) + b(18, 486, ST, 'Measure', 'last: 5 mm', '#fff', ic.size(148, 744)) + b(648, 486, BR, 'Next room', 'Kitchen', '#fff', ic.next(1150, 606));
  const scr = await raw(svg(s, sw, sh)), lt = (i: number) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const yaw = -0.16, tilt = -0.3, roll = -0.045, cy = Math.cos(yaw), sy = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt), cr = Math.cos(roll), sr = Math.sin(roll);
  const loc = (p: V): V => { const x = p[0] + 0.02, y = p[1] + 0.02, z = p[2], a = x * cy - z * sy, b2 = x * sy + z * cy, c = y * ct - b2 * st, d = y * st + b2 * ct; return [a * cr + c * sr, -a * sr + c * cr, d]; };
  const HX = 1.56, HY = 1.05, SX = 1.4, SY = SX * (sh / sw);
  const slab = (x: number, y: number, z: number) => { const d = box(x, y, z, HX, HY, 0.1, 0.07), q = box(Math.abs(x) - HX + 0.1, Math.abs(y) - HY + 0.1, z, 0.2, 0.2, 0.15, 0.09); return Math.max(smin(d, q, 0.05), -box(x, y, z - 0.13, SX + 0.02, SY + 0.02, 0.05, 0.02)); };
  const cap = (x: number, y: number, z: number, a: V, b2: V, r0: number, r1: number) => { const bx = b2[0] - a[0], by = b2[1] - a[1], bz = b2[2] - a[2], qx = x - a[0], qy = y - a[1], qz = z - a[2], t = clamp((qx * bx + qy * by + qz * bz) / (bx * bx + by * by + bz * bz)); return Math.hypot(qx - bx * t, qy - by * t, qz - bz * t) - mix(r0, r1, t); };
  // Left glove holds, thumb over the edge. Right glove presses, one thick finger.
  const gl = (x: number, y: number, z: number) => {
    let d = smin(cap(x, y, z, v(-2.25, -0.8, -0.05), v(-1.8, -0.3, 0.2), 0.34, 0.25), cap(x, y, z, v(-1.8, -0.3, 0.2), v(-1.5, 0.02, 0.24), 0.24, 0.19), 0.12); d = smin(d, cap(x, y, z, v(-2.3, -0.7, -0.4), v(-2.75, -1.7, -0.6), 0.5, 0.52), 0.25);
    let e = smin(cap(x, y, z, v(-0.68, 0.25, 0.27), v(-0.2, -0.22, 0.62), 0.165, 0.2), cap(x, y, z, v(-0.2, -0.22, 0.62), v(0.4, -0.72, 0.8), 0.2, 0.25), 0.1); e = smin(e, cap(x, y, z, v(0.42, -0.8, 0.8), v(1.15, -1.6, 0.75), 0.42, 0.52), 0.25);
    for (let i = 0; i < 3; i++) { const o = i * 0.24; e = smin(e, smin(cap(x, y, z, v(0.42 + o, -0.56 - o * 0.15, 0.85), v(0.12 + o * 0.95, -0.55 - o * 0.55, 1.12), 0.2, 0.185), cap(x, y, z, v(0.12 + o * 0.95, -0.55 - o * 0.55, 1.12), v(0.3 + o * 0.9, -0.86 - o * 0.35, 1.08), 0.185, 0.17), 0.05), 0.06); }
    return Math.min(d, e) + 0.004 * Math.sin(x * 60) * Math.sin(y * 60) * Math.sin(z * 60);
  };
  const cuff = (x: number, y: number, z: number) => Math.min(cap(x, y, z, v(1.1, -1.52, 0.75), v(1.9, -2.4, 0.7), 0.58, 0.66), cap(x, y, z, v(-2.72, -1.6, -0.6), v(-3.1, -2.6, -0.7), 0.58, 0.62)) + 0.014 * Math.sin((x - y) * 26);
  const f = (x: number, y: number, z: number) => { const q = loc([x, y, z]); return Math.min(slab(q[0], q[1], q[2]), gl(q[0], q[1], q[2]) * 0.86, cuff(q[0], q[1], q[2]) * 0.8); };
  // Rain standing on the glass
  const drop = (x: number, y: number): [number, number, number] => { let best: [number, number, number] = [0, 0, 0]; for (const [g, s0, p] of [[0.13, 1, 0.17], [0.055, 2, 0.1]] as const) { const i = Math.floor(x / g), j = Math.floor(y / g); if (hash(i, j, s0) > p) continue; const r = g * (0.2 + 0.26 * hash(i, j, s0 + 5)), cx = (i + 0.5 + 0.2 * (hash(i, j, s0 + 9) - 0.5)) * g, cy0 = (j + 0.5) * g, u = (cx / SX + 1) * 640, w = (1 - cy0 / SY) * 430; if ((w < 104 && (u < 460 || u > 960)) || (w > 112 && ((w - 112) % 374) < 158 && (u < 640 ? u : u - 630) < 480)) continue; const dx = (x - cx) / r, dy = (y - cy0) / (r * 1.12), q = Math.hypot(dx, dy) + 0.12 * (noise(x * 60, y * 60, 3) - 0.5); if (q < 1) best = [dx, dy, q]; } return best; };
  const eye = v(0, 0.35, 6.4), cam = lens({ eye, at: v(-0.02, -0.12, 0), fov: 24.5 }, W, H), key = norm(v(-0.45, 0.8, 0.55)), from = starts(f, eye, cam.ray, W, H, 3.5, 11, 0.8);
  const lap = (px: number, py: number): RGB => { // scaffold, boards and wet brick, out of focus
    const u = px / W, w = py / H, n = fbm(u * 5, w * 5, 3, 3); let c = lerp(L('#c7825c'), L('#9c4b34'), smooth(0.1, 0.9, n * 0.7 + w * 0.4)); const row = Math.abs(((w * 11) % 1) - 0.5); c = scale(c, 0.9 + 0.16 * smooth(0.5, 0.34, row));
    c = lerp(c, L('#f3dcc0'), 0.5 * smooth(0.5, 0, w)); for (const [a, r, ho] of [[0.115, 0.017, 0], [0.905, 0.019, 0], [0.13, 0.03, 1]] as const) { const q = ho ? Math.abs(w - a) / (r * 1.0) : Math.abs(u - a) / r; if (q < 1.35) c = lerp(c, scale(L('#8fb0c9'), 0.55 + 0.75 * Math.sqrt(Math.max(0, 1 - Math.min(1, q * q)))), smooth(1.35, 0.8, q)); }
    const rn = noise(px / 3.2 + py * 0.045, py / 120, 9); return plus(c, [1, 1, 1], 0.13 * smooth(0.82, 0.97, rn));
  };
  const im = render(W, H, (px, py) => {
    const d = cam.ray(px, py), t = march(f, eye, d, from(px, py), 11, 130, 0.9); if (t >= 11) return lap(px, py);
    const p = add(eye, d, t), q = loc(p); let n = normal(f, p, 0.003); const sf = shadow(f, add(p, n, 0.015), key, 4, 0.16), ao = occ(f, p, n, 0.3), sl = slab(q[0], q[1], q[2]), nl = Math.max(0, dot(n, key));
    const lit = (b0: RGB): RGB => mul(b0, [1.6 * nl * sf + 0.5 * (0.35 + 0.65 * ao), 1.55 * nl * sf + 0.52 * (0.35 + 0.65 * ao), 1.45 * nl * sf + 0.58 * (0.35 + 0.65 * ao)]);
    if (sl < 0.004) {
      if (q[2] > 0.06 && Math.abs(q[0]) < SX && Math.abs(q[1]) < SY) {
        const dr = drop(q[0] * 1, q[1] * 1), wet = dr[2] > 0, bend = wet ? 0.05 * dr[2] : 0; let x = ((q[0] - dr[0] * bend) / SX + 1) * 0.5 * sw, y = (1 - (q[1] - dr[1] * bend) / SY) * 0.5 * sh; x = clamp(x, 0, sw - 2); y = clamp(y, 0, sh - 2);
        const i = x | 0, j = y | 0, a = x - i, e = y - j, g = (k: number) => { const o = (j * sw + i) * 4 + k; return mix(mix(lt(scr.d[o]!), lt(scr.d[o + 4]!), a), mix(lt(scr.d[o + sw * 4]!), lt(scr.d[o + sw * 4 + 4]!), a), e); };
        let c: RGB = scale([g(0), g(1), g(2)], 0.5 + 0.5 * Math.min(1, 0.35 + 0.75 * sf) * (0.5 + 0.5 * ao) + 0.12);
        if (wet) { const z = Math.sqrt(1 - dr[2] * dr[2]); c = scale(c, 0.86 + 0.34 * smooth(-0.6, 0.9, -dr[1])); n = norm([dr[0], dr[1], z]); c = plus(c, [1, 1, 1], 0.95 * smooth(0.22, 0.1, Math.hypot(dr[0] + 0.35, dr[1] - 0.42))); }
        const F = fres(n, d, 0.04), r = refl(d, n); return plus(c, [0.9, 0.93, 1], F * (0.5 + 0.8 * smooth(0, 0.8, r[1])));
      }
      const cn = Math.abs(q[0]) > HX - 0.36 && Math.abs(q[1]) > HY - 0.36 && q[2] > -0.2 && box(Math.abs(q[0]) - HX + 0.1, Math.abs(q[1]) - HY + 0.1, q[2], 0.2, 0.2, 0.15, 0.09) < 0.03;
      return plus(lit(cn ? L('#ff7a1c') : L('#3a4358')), [1, 1, 1], ggx(n, d, key, 0.4) * sf * 0.3);
    }
    if (gl(q[0], q[1], q[2]) < 0.01) { // rubber palm, knitted back
      const grip = q[1] > -0.65 && q[0] < 0.1 && q[0] > -2; const kn = 0.86 + 0.2 * Math.sin(q[0] * 70 + Math.sin(q[1] * 40)) * Math.sin(q[1] * 70); return plus(lit(grip ? L('#ffc531') : scale(L('#4f8fd0'), kn)), [1, 1, 1], ggx(n, d, key, grip ? 0.32 : 0.6) * sf * 0.4);
    }
    const hv = Math.abs(((q[0] - q[1]) % 0.62 + 0.62) % 0.62 - 0.31) < 0.075; return lit(hv ? L('#f3f0e4') : L('#ff7a1c'));
  }, 12, 3);
  await save('g2', im, 58);
};

export const g3 = async () => {
  // Three sheets on the office table. Nobody wrote them.
  const pw = 610, ph = 862; const defs = '<filter id="s" x="-20%" y="-20%" width="150%" height="150%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="16"/></filter><filter id="t" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="4"/></filter>';
  const sheet = (x: number, y: number, a: number, body: string) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(.855)">${R(12, 18, pw, ph, '#5a3a24', 0, 'opacity=".5" filter="url(#s)"')}${R(3, 4, pw, ph, '#5a3a24', 0, 'opacity=".55" filter="url(#t)"')}${R(0, 0, pw, ph, '#fffdf7')}${body}</g>`;
  const m = 46, foot = (n: number) => Ln(m, ph - 62, pw - m, ph - 62, STONE3, 1.6) + T(m, ph - 32, 'Kestle & Roe Structural', 18, { f: DIM }) + T(pw - m, ph - 32, `${n} of 9`, 18, { f: DIM, a: 'e' });
  // 1. Front page
  let a = R(0, 0, pw, 246, OR) + T(m, 92, 'Inspection', 58, { w: 780, f: '#fff' }) + T(m, 152, 'report', 58, { w: 780, f: '#fff' }) + T(m, 208, '14 Tanner Row, first floor', 25, { f: '#fff', w: 560 });
  a += plan(m + 6, 296, (pw - 2 * m - 12) / 15.6, 0, false) + T(m, 678, 'Two things need doing this week.', 25, { w: 700 }) + P(m, 710, 'The crack in the east wall has not moved since March, but it wants a gauge. The studio lintel needs a longer bearing.', 20.5, pw - 2 * m, 1.4, { f: '#333a4c' }) + foot(1);
  // 2. Finding 4
  let b = T(m, 76, '4', 60, { w: 780, f: BR }) + T(m + 58, 52, 'Stepped crack in the brick', 28, { w: 720 }) + T(m + 58, 82, 'Studio, east wall. Do this week.', 20.5, { f: DIM });
  b += await embed(wallPic(pw - 2 * m, 330, 4.4, 4.4), m, 112, pw - 2 * m, 330) + card(m + 262, 352, 0.72) + P(m, 484, 'Follows the mortar from the window head to the floor. Clean edges, so it is recent. Nothing on the inside face.', 21, pw - 2 * m, 1.42, { f: '#333a4c' });
  b += T(m, 612, 'Width since it was found', 22, { w: 680 }); const ms: [string, number][] = [['Mar', 5], ['Apr', 5], ['Jun', 5], ['Aug', 5], ['Oct', 5]]; ms.forEach(([l, q], i) => { const x = m + i * 106; b += R(x, 728 - q * 16, 84, q * 16, i === 4 ? BR : '#f3b48e') + T(x + 42, 728 - q * 16 - 9, `${q} mm`, 19, { a: 'm', w: 600 }) + T(x + 42, 754, l, 19, { a: 'm', f: DIM }); }); b += foot(4);
  // 3. Schedule
  let c = T(m, 78, 'What to do, and when', 32, { w: 740 }); let y = 128; const cost: Record<number, number> = { 1: 420, 2: 160, 3: 45, 4: 90, 5: 1150, 6: 310, 7: 125 };
  for (const q of [1, 2, 3] as const) { c += R(m, y - 26, pw - 2 * m, 38, ACT[q][1]) + T(m + 14, y, ACT[q][0], 21, { w: 680, f: '#fff' }); y += 46; for (const f of FINDS.filter((z) => z.act === q)) { c += T(m + 14, y, String(f.n), 21, { w: 720 }) + T(m + 46, y, f.what, 21) + T(pw - m - 10, y, `£${cost[f.n]!.toLocaleString('en-GB')}`, 21, { a: 'e', w: 600 }) + T(m + 46, y + 25, `${f.room}, ${f.size}`, 18, { f: DIM }); y += 58; } y += 14; }
  const sum = Object.values(cost).reduce((p, q) => p + q, 0); c += Ln(m, y - 28, pw - m, y - 28, INK, 2.5) + T(m + 14, y + 6, 'Estimate', 24, { w: 700 }) + T(pw - m - 10, y + 6, `£${sum.toLocaleString('en-GB')}`, 28, { w: 740, a: 'e' });
  c += S(`M${m + 20} ${y + 74}c18 -52 34 -50 26 -8c-4 26 12 6 22 -10c8 -12 8 14 20 4c14 -10 12 -34 24 -30c10 4 -14 34 4 32c22 -2 30 -26 52 -20c20 6 40 4 74 -6`, '#1f3f8f', 3.4, 'stroke-linecap="round"') + T(pw - m - 10, y + 72, 'Signed on site, 12:46', 19, { a: 'e', f: DIM }) + foot(9);
  // Table: oiled oak, light from the left
  const top = render(W, H, (px, py) => { const pl = Math.floor(py / 214 + 0.32), g = fbm(px / 520 + pl * 9, py / 22 + 2.2 * fbm(px / 300, py / 120 + pl, 4, 3), 5 + pl, 3), e = Math.abs(((py / 214 + 0.32) % 1) - 0.5); let k = lerp(L('#d9a066'), L('#a8683a'), smooth(0.3, 0.72, g)); k = scale(k, (0.9 + 0.12 * hash(pl, 3)) * (e > 0.494 ? 0.6 : 1) * (1.12 - 0.26 * (px / W) - 0.1 * (py / H))); return k; }, 1e9);
  // Shadow of a window bar across the table and the paper, because this is a sundial of a site
  const light = `<g filter="url(#s)" opacity=".2">${D('M-40 1040L520 -40H590L30 1040Z', '#3a2418')}${D('M900 1040L1460 -40H1530L970 1040Z', '#3a2418')}</g>`;
  const pencil = `<g transform="translate(1096 948) rotate(-7)">${R(6, 12, 420, 20, '#4a2f1d', 8, 'opacity=".45" filter="url(#t)"')}${R(0, 0, 372, 9, '#ffc531')}${R(0, 8, 372, 9, '#e8a21e')}${D('M372 0L418 8.5L372 17Z', '#edcfa2')}${D('M404 6L418 8.5L404 11Z', INK)}${R(-26, 0, 26, 17, '#c9ced6')}${R(-46, 0, 22, 17, '#f0806a', 4)}</g>`;
  await save('g3', png(svg(`<defs>${defs}</defs>${await embed(top, 0, 0, W, H)}${sheet(1070, 104, 1.5, c)}${sheet(538, 118, -0.6, b)}${sheet(6, 128, -1.8, a)}${light}${pencil}`)), 62);
};
