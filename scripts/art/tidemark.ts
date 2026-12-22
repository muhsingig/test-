/** Tidemark: the berth board. One tide function and one schedule feed all three pictures, so they agree with each other. */
import { GLASS } from './glass';
import sharp from 'sharp';
import { C, clamp, D, H, INK, Ln, mix, noise, over, P, png, pts, R, raw, rng, S, save, saveFlat, smooth, STONE, svg, T, tw, W, type Pic, type RGB, lin, unlin } from './kit';

export const symbol = 'tide', glass = GLASS.tidemark;

// ─── The harbour ────────────────────────────────────────────────────────────
/** Height of tide above chart datum, metres, at t hours after midnight. */
const tide = (t: number) => 3.1 + 2.12 * Math.cos((2 * Math.PI * (t - 4.3)) / 12.42) + 0.1 * Math.cos((2 * Math.PI * (t - 15)) / 24.84);
const turns = () => { const o: { t: number; h: number; hi: boolean }[] = []; for (let t = 0.02; t < 24; t += 1 / 60) { const a = tide(t - 1 / 60), b = tide(t), c = tide(t + 1 / 60); if ((b > a && b >= c) || (b < a && b <= c)) o.push({ t, h: b, hi: b > a }); } return o; };
const hm = (t: number) => { const m = Math.round(t * 60); return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
/** Bed level against datum. Positive dries. The board lists the highest beds first, so the tide uncovers it from the top. */
const BERTHS: [string, string, number][] = [['1', 'Slip', 3.4], ['2', 'Old Quay', 2.7], ['3', 'Fish Dock', 2.0], ['4', 'Fish Dock', 1.4], ['5', 'North Wall', -2.4], ['6', 'North Wall', -3.1], ['7', 'North Wall', -3.8], ['8', 'Ferry', -4.6], ['9', 'Outer', -5.5], ['10', 'Outer', -6.2], ['11', 'Deep Water', -8.0]];
type Kind = 'fish' | 'cargo' | 'ferry' | 'work';
interface Stay { name: string; kind: Kind; draught: number; b: number; t0: number; t1: number }
const NAMES: Record<Kind, string[]> = {
  fish: ['Grey Tern', 'Oda Lind', 'Kittiwake', 'Provider', 'Two Sisters', 'Sela Quist', 'Morning Star', 'Bright Ray', 'Halcyon', 'Ebb Tide', 'Fulmar', 'Our Joan', 'Silver Spray', 'Wendover'],
  cargo: ['Maren Voss', 'Baltic Heron', 'Ingrid Solane', 'Corvane', 'Hollin Trader', 'Astrid K', 'Norrland', 'Pell Bridge', 'Vesper Sound', 'Tamsin Grey', 'Ostrava', 'Kestrel Bay', 'Lindholm', 'Aldine'],
  ferry: ['Sound of Marr', 'Isle of Brae', 'Sound of Marr', 'Isle of Brae', 'Sound of Marr', 'Isle of Brae'],
  work: ['Pilot 2', 'Dredger Sill', 'Buoy tender', 'Tug Bran', 'Tug Orla', 'Survey 1', 'Pilot 1', 'Tug Moss', 'Lifeboat', 'Workboat', 'Tug Inch', 'Survey 2'],
};
const plan = (): Stay[] => {
  const r = rng(41), out: Stay[] = [], left = { fish: [...NAMES.fish], cargo: [...NAMES.cargo], ferry: [...NAMES.ferry], work: [...NAMES.work] };
  const take = (k: Kind) => left[k].shift() ?? '';
  const fits = (b: number, d: number, t0: number, t1: number) => { for (let t = t0; t <= t1; t += 1 / 30) if (tide(t) - BERTHS[b]![2] < d + 0.3) return false; return true; };
  // Drying berths: one stay in each high water, as long as the boat stays afloat.
  for (let b = 0; b < 4; b++) for (const hw of turns().filter((q) => q.hi)) {
    const draught = [1.2, 1.7, 2.0, 2.4][b]! - (hw.t < 12 ? 0.1 : 0), kind: Kind = b < 1 ? 'work' : 'fish'; let a = hw.t, z = hw.t;
    while (a > 0.2 && fits(b, draught, a - 0.05, a)) a -= 0.05; while (z < 23.8 && fits(b, draught, z, z + 0.05)) z += 0.05;
    a += 0.15 + r() * 0.35; z -= 0.1 + r() * 0.4; if (z - a > 5.4 && b > 1) { const m = a + (z - a) * (0.46 + r() * 0.1); out.push({ name: take(kind), kind, draught, b, t0: a, t1: m - 0.12 }, { name: take('fish'), kind: 'fish', draught: draught - 0.2, b, t0: m + 0.14, t1: z }); } else out.push({ name: take(kind), kind, draught, b, t0: a, t1: z });
  }
  const want: [number, Kind[], number][] = [[4, ['fish', 'work', 'cargo', 'fish', 'fish'], 0.3], [5, ['cargo', 'work', 'cargo', 'fish', 'work'], 0.9], [6, ['cargo', 'fish', 'cargo', 'work', 'work'], 0.2], [7, ['ferry', 'ferry', 'ferry', 'ferry', 'ferry', 'ferry'], 5.6], [8, ['cargo', 'work', 'cargo'], 0.4], [9, ['cargo', 'work', 'cargo', 'work'], 1.3], [10, ['cargo', 'cargo', 'fish', 'cargo'], 0.2]];
  for (const [b, ks, s] of want) {
    let t = s; const gap = b === 7 ? 1.32 : 0.55, sum = 23.7 - s - gap * (ks.length - 1), ws = ks.map((k) => (k === 'ferry' ? 1 : k === 'cargo' ? 1.6 : k === 'fish' ? 1 : 0.75) * (k === 'ferry' ? 1 : 0.8 + 0.5 * r())), tot = ws.reduce((a, c) => a + c, 0);
    ks.forEach((k, i) => { const d = (sum * ws[i]!) / tot, u = r(); out.push({ name: take(k) || 'Tug Bran', kind: k, draught: Math.floor(10 * Math.min(0.55 - BERTHS[b]![2], k === 'cargo' ? 3.4 + u * Math.min(3.2, -BERTHS[b]![2] - 2.6) : k === 'ferry' ? 3.2 : 2.1 + u)) / 10, b, t0: t, t1: t + d - (b === 7 ? 0 : r() * 0.5) }); t += d + gap; });
  }
  for (const q of out) if (!fits(q.b, q.draught, q.t0, q.t1)) throw new Error(`${q.name} would ground`);
  return out;
};
const DAY = plan();

// ─── The board ──────────────────────────────────────────────────────────────
interface Theme { bg: string; ink: string; dim: string; line: string; sand: string; sandInk: string; w: string[]; foam: string; bar: Record<Kind, [string, string]>; now: string; panel: string }
const LIGHT: Theme = { bg: STONE, ink: INK, dim: '#565c6b', line: '#1d2436', sand: '#f6d79a', sandInk: '#7a5a1e', w: ['#a8e4dc', '#7fd6d2', '#55c3c6', '#35adb8', '#2496a8'], foam: '#e4f8ee', bar: { cargo: ['#1d2f55', '#fff'], fish: ['#f2604f', '#1d1420'], ferry: ['#ffd95e', '#1d2436'], work: ['#fffaf0', '#1d2436'] }, now: '#d63a2c', panel: STONE };
const NIGHT: Theme = { bg: '#141a2b', ink: '#e8dcc4', dim: '#a59c8b', line: '#8fb6c4', sand: '#4a3620', sandInk: '#e3b26a', w: ['#173f4d', '#164958', '#155263', '#145b6d', '#136376'], foam: '#3e8790', bar: { cargo: ['#7fb4bf', '#10182a'], fish: ['#e27355', '#1a0f12'], ferry: ['#e8b452', '#1a1408'], work: ['#c9bfae', '#141a2b'] }, now: '#ff8a5c', panel: '#141a2b' };
const X0 = 214, X1 = 1576, Y0 = 292, RH = 60, px = (t: number) => X0 + ((X1 - X0) * t) / 24;
/** Tide height to page: berth 4's bed sits on row 4, berth 1's on row 1. */
const ty = (h: number) => Y0 + RH * 3.5 - ((h - 1.4) / (2 / 3)) * RH;
const board = (th: Theme, now: number) => {
  const wave = (dy: number, k = 1) => pts(Array.from({ length: 241 }, (_, i) => { const t = i / 10; return [px(t), ty(tide(t - dy * 0.004)) * k + dy + (1 - k) * 700] as const; }));
  const foot = Y0 + RH * 11; let s = '';
  s += R(0, 0, W, H, th.bg) + R(X0, Y0, X1 - X0, RH * 4.6, th.sand); // the beds the tide uncovers
  s += D(`${wave(0)}L${X1} ${foot}L${X0} ${foot}Z`, th.w[0]!);
  [[78, 0.86, 1], [170, 0.74, 2], [262, 0.62, 3], [350, 0.5, 4]].forEach(([dy, k, i]) => (s += D(`${pts(Array.from({ length: 121 }, (_, j) => { const t = j / 5, y = ty(tide(t - dy! * 0.003)); return [px(t), Math.min(foot, (y - 420) * k! + 420 + dy!)] as const; }))}L${X1} ${foot}L${X0} ${foot}Z`, th.w[i!]!)));
  s += S(wave(0), th.foam, 7) + R(px(now) - 2, 176, 4, foot - 176, th.now);
  for (let i = 0; i <= 11; i++) s += Ln(24, Y0 + i * RH, X1, Y0 + i * RH, th.line, 1.2, 'opacity=".28"');
  for (let h = 0; h <= 24; h += 2) s += Ln(px(h), Y0, px(h), foot, th.line, 1.2, 'opacity=".16"') + (h === 24 ? '' : T(px(h), foot + 30, `${String(h % 24).padStart(2, '0')}:00`, 20, { f: th.dim, a: h ? 'm' : 's' }));
  BERTHS.forEach(([n, l, bed], i) => { const y = Y0 + i * RH; s += T(62, y + 40, n, 31, { w: 740, f: th.ink, a: 'e' }) + T(78, y + 27, l, 20, { w: 600, f: th.ink }) + T(78, y + 49, bed > 0 ? `dries ${bed.toFixed(1)}` : `${(-bed).toFixed(1)} m`, 18.5, { f: th.dim }); });
  for (const q of DAY) {
    const x = px(q.t0), w = px(q.t1) - x, y = Y0 + q.b * RH + 7, h = RH - 14, [f, k] = th.bar[q.kind];
    const past = q.t1 < now; s += `<g${past ? ' opacity=".84"' : ''}>${D(`M${x.toFixed(1)} ${y}H${(x + w - 15).toFixed(1)}Q${(x + w - 3).toFixed(1)} ${y + h * 0.3} ${(x + w).toFixed(1)} ${y + h / 2}Q${(x + w - 3).toFixed(1)} ${y + h * 0.7} ${(x + w - 15).toFixed(1)} ${y + h}H${x.toFixed(1)}Z`, f)}`;
    const two = tw(q.name, 20.5, { w: 640 }) + tw(`${q.draught.toFixed(1)} m`, 18.5) + 46 < w;
    let nm = q.name; if (tw(nm, 20.5, { w: 640 }) + 22 > w) nm = nm.split(' ').pop()!;
    s += T(x + 11, y + 30, nm, 20.5, { w: 640, f: k }) + (two ? T(x + w - 22, y + 30, `${q.draught.toFixed(1)} m`, 18.5, { f: k, a: 'e', o: 0.86 }) : '') + '</g>';
  }
  // Turns of the tide, written on the water itself
  for (const q of turns()) s += q.hi ? T(px(q.t), ty(q.h) + 50, `High ${hm(q.t)}`, 23, { w: 680, a: 'm', f: th.ink }) + T(px(q.t), ty(q.h) + 77, `${q.h.toFixed(1)} m`, 21, { a: 'm', f: th.ink }) : T(px(q.t) + (Math.abs(q.t - now) < 2 ? 14 : 0), Y0 - 38, `Low ${hm(q.t)}`, 23, { w: 680, a: Math.abs(q.t - now) < 2 ? 's' : 'm', f: th.ink }) + T(px(q.t) + (Math.abs(q.t - now) < 2 ? 14 : 0), Y0 - 12, `${q.h.toFixed(1)} m`, 21, { a: Math.abs(q.t - now) < 2 ? 's' : 'm', f: th.dim });
  // Header
  const inn = DAY.filter((q) => q.t0 <= now && q.t1 > now).length, next = DAY.filter((q) => q.t0 > now).sort((a, b) => a.t0 - b.t0)[0]!;
  s += T(24, 66, 'Thursday 14 May', 40, { w: 740, f: th.ink }) + T(24, 104, `${DAY.length} vessels, ${BERTHS.length} berths`, 23, { f: th.dim });
  s += T(X1, 66, `${inn} alongside`, 40, { w: 740, f: th.ink, a: 'e' }) + T(X1, 104, `Next: ${next.name}, berth ${BERTHS[next.b]![0]}, ${hm(next.t0)}`, 23, { f: th.dim, a: 'e' });
  const key: [Kind, string][] = [['cargo', 'Cargo'], ['fish', 'Fishing'], ['ferry', 'Ferry'], ['work', 'Harbour craft']]; let kx = 470;
  for (const [k, l] of key) { s += R(kx, 46, 30, 20, th.bar[k][0], 3, k === 'work' && th === LIGHT ? `stroke="${INK}" stroke-width="1.5"` : '') + T(kx + 40, 64, l, 21, { f: th.ink }); kx += 40 + tw(l, 21) + 30; }
  s += R(px(now) - 44, 146, 88, 36, th.now, 4) + T(px(now), 171, hm(now), 23, { w: 700, a: 'm', f: th === LIGHT ? '#fff' : '#1a0f12' });
  return svg(s);
};

export const g1 = async () => saveFlat('g1', png(board(LIGHT, 10.4)));

export const g2 = async () => {
  // Berth 4, close. The water is level; the bed comes up to meet the ship.
  const bed = 1.4, her = DAY.find((q) => q.name === 'Maren Voss')!, name = her.name, d = her.draught, t0 = 5.6, t1 = 12.5, need = d + 0.3, x0 = 0, x1 = 1040, ts = 3.4, te = 16.9, X = (t: number) => x0 + ((x1 - x0) * (t - ts)) / (te - ts), sy = 452, k = 104, Y = (m: number) => sy + m * k, dep = (t: number) => tide(t) - bed;
  let hit = t0; while (dep(hit) >= d) hit += 1 / 60; let free = hit; while (dep(free) < d) free += 1 / 60;
  let back = free; while (dep(back) < need) back += 1 / 60; let last = back; while (last < 30 && dep(last) >= need) last += 1 / 60;
  const seabed = (o: number) => Array.from({ length: 131 }, (_, i) => { const t = ts + (i / 130) * (te - ts); return [X(t), Y(dep(t)) + o + 3.5 * Math.sin(i * 1.7) * Math.sin(i * 0.43)] as const; });
  const a = X(t0), b = X(t1), keel = Y(d);
  const hull = `M${a} ${sy - 96}L${b - 20} ${sy - 96}L${b + 44} ${sy - 124}Q${b + 12} ${sy + 40} ${b - 40} ${keel - 26}Q${b - 56} ${keel} ${b - 92} ${keel}H${a + 52}Q${a + 8} ${keel} ${a - 2} ${keel - 90}Z`;
  let s = R(0, 0, W, H, STONE) + R(0, 176, x1, sy - 176, '#ffe9c2') + R(0, sy, x1, H - sy, '#7fd6d2') + R(0, sy + 130, x1, H, '#55c3c6') + R(0, sy + 260, x1, H, '#35adb8');
  s += `<defs><clipPath id="sea"><path d="${pts(seabed(0))}L${x1} ${H}L0 ${H}Z"/></clipPath><clipPath id="hull"><path d="${hull}"/></clipPath></defs>`;
  // Ship: superstructure, hatches, hull in two paints
  s += R(a + 22, sy - 226, 96, 132, '#fffaf0') + R(a + 8, sy - 240, 124, 18, INK) + R(a + 52, sy - 266, 42, 28, '#f2604f') + R(a + 52, sy - 258, 42, 9, '#fffaf0'); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) s += R(a + 32 + i * 27, sy - 208 + j * 46, 18, 20, '#35adb8');
  for (let i = 0; i < 3; i++) s += R(a + 150 + i * 108, sy - 118, 92, 24, ['#ffd95e', '#ff9d6b', '#ffd95e'][i]!);
  s += R(b - 44, sy - 190, 8, 96, INK) + D(hull, '#1d2f55') + `<g clip-path="url(#hull)">${R(a - 20, sy + 10, 800, 500, '#c94a3c')}${R(a - 20, sy, 800, 12, '#fffaf0')}</g>`;
  s += T(a + 40, sy - 40, name, 34, { w: 720, f: '#fff' });
  // The bed, drawn over the hull so the bite is plain to see
  const W1 = pts(seabed(0)); s += D(`${W1}L${x1} ${H}L0 ${H}Z`, '#f0c67c') + D(`${pts(seabed(56))}L${x1} ${H}L0 ${H}Z`, '#e3ad5c') + D(`${pts(seabed(132))}L${x1} ${H}L0 ${H}Z`, '#cf9446');
  s += `<g clip-path="url(#sea)"><g clip-path="url(#hull)">${R(a - 20, 100, 900, 800, '#f2604f')}`; for (let i = -10; i < 60; i++) s += Ln(a + i * 26, 960, a + i * 26 + 420, 540 - 200, '#a92a22', 7); s += '</g></g>';
  // Marks
  const mark = (t: number, l: string, side: 1 | -1) => Ln(X(t), sy - 2, X(t), Y(dep(t)) + 118, INK, 3) + C(X(t), Y(dep(t)), 9, INK) + R(X(t) + (side < 0 ? -tw(l, 25, { w: 680 }) - 28 : 0), Y(dep(t)) + 112, tw(l, 25, { w: 680 }) + 28, 46, INK, 4) + T(X(t) + side * 14, Y(dep(t)) + 144, l, 25, { w: 680, f: '#fff', a: side < 0 ? 'e' : 's' });
  s += mark(hit, `Touches ${hm(hit)}`, -1) + mark(free, `Floats ${hm(free)}`, -1);
  for (let t = 4; t <= 16; t += 2) s += T(X(t), H - 24, hm(t), 22, { a: 'm', w: 550 }) + R(X(t) - 1.5, H - 62, 3, 12, INK);
  s += R(0, 0, x1, 176, STONE) + T(48, 82, 'Berth 4, Fish Dock', 44, { w: 740 }) + T(48, 126, 'Thursday 14 May. The bed here dries 1.4 m.', 25, { f: '#565c6b' });
  // The reason
  const q = x1 + 52, w = W - q - 48, dim = '#565c6b'; s += R(x1, 0, W - x1, H, STONE) + R(x1, 0, 14, H, '#d63a2c');
  s += T(q, 90, 'Not here,', 58, { w: 760 }) + T(q, 152, 'not at this time', 58, { w: 760 }).replace(/^/, '');
  s += P(q, 216, `${name} draws ${d.toFixed(1)} m. From ${hm(hit)} until ${hm(free)} there is less than that in berth 4. At ${hm(turns().find((v) => !v.hi)!.t)} it is dry.`, 27, w, 1.42);
  const row = (y: number, l: string, v: string) => T(q, y, l, 25, { f: dim }) + T(W - 48, y, v, 25, { w: 650, a: 'e' }) + Ln(q, y + 17, W - 48, y + 17, '#cfc6b5', 2);
  s += row(450, 'Asked for', `${hm(t0)} to ${hm(t1)}`) + row(502, 'Needs, with margin', `${need.toFixed(1)} m`) + row(554, 'Afloat again', hm(back));
  s += T(q, 642, 'Where she does fit', 31, { w: 720 });
  let low = 99; for (let t = her.t0; t <= her.t1; t += 1 / 60) low = Math.min(low, tide(t) - BERTHS[her.b]![2]);
  const opt = (y: number, a1: string, b1: string, f: string, c: string) => R(q, y, w, 112, f, 6, f === STONE ? `stroke="${INK}" stroke-width="3"` : '') + T(q + 26, y + 48, a1, 28, { w: 700, f: c }) + T(q + 26, y + 84, b1, 23, { f: c }) + D(`M${W - 96} ${y + 40}l18 16l-18 16`, 'none', `stroke="${c}" stroke-width="5"`);
  s += opt(672, `Berth ${BERTHS[her.b]![0]}, from ${hm(her.t0)}`, `${low.toFixed(1)} m at the lowest`, '#0f7f92', '#fff') + opt(804, `Berth 4, from ${hm(back)}`, `afloat until ${hm(last)}`, STONE, INK);
  await saveFlat('g2', png(svg(s)));
};

export const g3 = async () => {
  // The same board after dark, on the wall of the control room. Traced by hand: a screen, a desk that reflects it, a window.
  const tx = await raw(board(NIGHT, 2.7)), out: Pic = { d: new Uint8Array(W * H * 3), w: W, h: H };
  const soft = await sharp(png(board(NIGHT, 2.7))).resize(400, 250).blur(5).removeAlpha().raw().toBuffer();
  const lt = new Float32Array(256).map((_, i) => lin(i));
  const tex = (u: number, v: number, b: number): RGB => {
    if (b > 0.5) { const k = (Math.min(249, (v * 250) | 0) * 400 + Math.min(399, (u * 400) | 0)) * 3, e = smooth(0, 0.03, Math.min(u, 1 - u, v, 1 - v)); return [lt[soft[k]!]! * e, lt[soft[k + 1]!]! * e, lt[soft[k + 2]!]! * e]; }
    // Bilinear, two taps across, enough for type at this angle
    let r = 0, g = 0, l = 0; for (let q = 0; q < 4; q++) { const x = clamp(u * W + (q & 1 ? 0.3 : -0.3), 0, W - 2), y = clamp(v * H + (q & 2 ? 0.3 : -0.3), 0, H - 2), i = x | 0, j = y | 0, a = x - i, c = y - j; for (const [p, o, w] of [[0, 0, (1 - a) * (1 - c)], [1, 0, a * (1 - c)], [0, 1, (1 - a) * c], [1, 1, a * c]] as const) { const k = ((j + o) * W + i + p) * 4; r += lt[tx.d[k]!]! * w; g += lt[tx.d[k + 1]!]! * w; l += lt[tx.d[k + 2]!]! * w; } }
    return [r / 4, g / 4, l / 4];
  };
  // Camera at (0.9, 1.75, 5.3) looking a little left. Screen on z = 0, x ±2.72, y 0.98..4.38. Desk top at y = 0.86.
  const eye = [1.35, 2.35, 5.7] as const, yaw = 0.262, pitch = 0.035, cy = Math.cos(yaw), syw = Math.sin(yaw), fk = 0.5, SX = 2.72, S0 = 1.12, S1 = 4.52, r0 = rng(9);
  const lights = Array.from({ length: 34 }, () => [-4.9 + r0() * 1.5, 1.75 + Math.pow(r0(), 2) * 1.0, r0(), 0.018 + r0() * 0.026] as const);
  const scene = (o: readonly number[], d: number[], blur: number): RGB => {
    const t = -o[2]! / d[2]!; if (t <= 0) return [0.012, 0.017, 0.035];
    const x = o[0]! + d[0]! * t, y = o[1]! + d[1]! * t, u = (x + SX) / (2 * SX), v = (S1 - y) / (S1 - S0);
    if (u > 0 && u < 1 && v > 0 && v < 1) return tex(u, v, blur);
    const ex = Math.max(0, Math.abs(x) - SX), ey = Math.max(0, y - S1, S0 - y), e = Math.hypot(ex, ey);
    if (e < 0.045) return [0.008, 0.01, 0.018];
    if (x < -3.28 && x > -5.05 && y > 1.3 && y < 4.1) { // window: harbour, late
      if (Math.abs(x + 4.16) < 0.035) return [0.01, 0.013, 0.024];
      let c: RGB = y > 1.98 + 0.05 * noise(x * 7, 1) ? [mix(0.05, 0.02, smooth(2, 4, y)), mix(0.085, 0.032, smooth(2, 4, y)), mix(0.17, 0.085, smooth(2, 4, y))] : [0.014, 0.034, 0.06];
      for (const [a, b, h, r] of lights) { const p = b > 1.98 ? 1.96 : b, q = Math.hypot(x - a, y - p); if (q < r + blur * 0.0006) { const c0: RGB = h < 0.5 ? [1, 0.58, 0.2] : h < 0.75 ? [0.95, 0.85, 0.6] : [0.15, 0.8, 0.6]; c = [c0[0] * 0.9, c0[1] * 0.9, c0[2] * 0.9]; } else if (Math.abs(x - a) < r * 0.7 && y < p && y > p - 0.42) { const k = 0.22 * (1 - (p - y) / 0.42) * (noise(x * 30, y * 70) > 0.4 ? 1 : 0.4); c = [c[0] + (h < 0.75 ? k : k * 0.2), c[1] + k * 0.6, c[2] + k * 0.3]; } }
      return c;
    }
    const g = 0.05 / (0.22 + e * e * 2.6) + 0.006; const wn = 0.9 + 0.2 * noise(x * 4, y * 4, 3);
    return [g * 0.42 * wn + 0.008, g * 0.62 * wn + 0.011, g * 0.72 * wn + 0.02];
  };
  for (let j = 0, q = 0; j < H; j++) for (let i = 0; i < W; i++, q += 3) {
    let a = ((i + 0.5) / W * 2 - 1) * fk * 1.6; const b = (1 - ((j + 0.5) / H) * 2) * fk + pitch, dz = -1; const dx = a * cy + dz * -syw * -1, dz2 = dz * cy + a * syw * -1; a = dx; const d = [a, b, dz2];
    // Desk
    const td = (0.92 - eye[1]) / d[1]!, zd = eye[2] + d[2]! * td; let c: RGB;
    if (d[1]! < 0 && zd > 0.55) {
      const p = [eye[0] + d[0]! * td, 0.92, zd], dist = 4 + (zd - 0.55) * 26, grain = 0.86 + 0.28 * noise(p[0]! * 3, zd * 40, 5), m = scene(p, [d[0]!, -d[1]!, d[2]!], dist), f = 0.16 + 0.5 * Math.pow(1 + d[1]! / Math.hypot(d[0]!, d[1]!, d[2]!), 3), gl = 0.05 / (1 + (zd - 0.2) * (zd - 0.2) * 0.7);
      c = [m[0] * f + gl * 0.46 * grain, m[1] * f + gl * 0.6 * grain, m[2] * f + gl * 0.72 * grain];
      if (zd < 0.6) c = [c[0] + 0.05, c[1] + 0.07, c[2] + 0.08];
    } else c = scene(eye, d, 0);
    for (let z = 0; z < 3; z++) out.d[q + z] = clamp(unlin(clamp(c[z]! * 1.18)), 0, 255) + noise(i * 0.9, j * 0.9, z) * 1.2;
  }
  // The night harbourmaster: head, headset, shoulders, chair back, and a mug
  const body = '#0b101e', X = 1290;
  const fig = `<defs><filter id="b" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="1.8"/></filter><filter id="g" x="-30%" y="-30%" width="160%" height="160%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="7"/></filter><linearGradient id="k" x1="0" y1="0" x2="1" y2=".25"><stop offset="0" stop-color="#7fc0c8"/><stop offset=".45" stop-color="#2b5364"/><stop offset="1" stop-color="${body}"/></linearGradient><clipPath id="m"><path id="p" d="M${X - 230} 1010C${X - 226} 912 ${X - 176} 872 ${X - 92} 850C${X - 52} 838 ${X - 42} 822 ${X - 42} 792C${X - 78} 764 ${X - 92} 726 ${X - 88} 684C${X - 84} 624 ${X - 48} 590 ${X + 2} 590C${X + 56} 590 ${X + 92} 626 ${X + 92} 688C${X + 94} 730 ${X + 80} 766 ${X + 46} 792C${X + 46} 822 ${X + 58} 838 ${X + 98} 850C${X + 184} 872 ${X + 232} 912 ${X + 238} 1010Z"/></clipPath></defs><g filter="url(#b)"><g clip-path="url(#m)">${R(X - 240, 580, 500, 440, body)}<g filter="url(#g)"><use xlink:href="#p" fill="none" stroke="url(#k)" stroke-width="20"/></g></g>${S(`M${X - 84} 690C${X - 98} 606 ${X - 52} 572 ${X + 2} 572C${X + 60} 572 ${X + 102} 606 ${X + 90} 690`, '#1a2438', 13)}${R(X - 102, 672, 30, 62, '#223049', 13)}${R(X + 76, 672, 30, 62, '#141c2e', 13)}${D(`M${X - 176} 1010L${X - 160} 944Q${X - 154} 922 ${X - 130} 922H${X + 130}Q${X + 154} 922 ${X + 160} 944L${X + 176} 1010Z`, '#18213a')}${S(`M${X - 172} 1000L${X - 158} 944Q${X - 152} 924 ${X - 130} 923H${X + 60}`, '#3f7482', 3)}</g>`;
  const mug = `<g filter="url(#b)">${S('M622 896q34 2 32 26q-2 24 -36 24', '#c9bfae', 9)}${D('M548 872H624L618 958Q617 968 604 968H568Q555 968 554 958Z', '#c9bfae')}${`<ellipse cx="586" cy="873" rx="38" ry="8" fill="#3a2a22"/>`}</g>`;
  await save('g3', await over(out, svg(fig + mug)), 50);
};
