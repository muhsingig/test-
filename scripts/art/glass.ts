/** The six windows. Each is a function from the 1280×800 plane to a colour: what the shards of that sculpture throw on the wall. */
import { clamp, fbm, hex, mix, noise, rng, smin, smooth, type Painter, type RGB } from './kit';

const TAU = Math.PI * 2;
const pal = <K extends string>(p: Record<K, string>) => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, hex(v as string)])) as Record<K, RGB>;
/** Drawn-glass unevenness: long streaks, plus broad thick and thin places. */
const streak = (ang: number, s: number, amt = 0.1) => { const c = Math.cos(ang), n = Math.sin(ang); return (x: number, y: number) => {
  const u = x * c + y * n, v = -x * n + y * c, w = fbm(u / 340, v / 130, s, 3) - 0.5, k = noise(u / 420 + w, v / 13 + w * 7, s + 7) - 0.5;
  return amt * (w * 1.9 + k * 0.55);
}; };

// ─── Tidemark: eleven berths standing in one tide ───────────────────────────
const tidemark = (): Painter => {
  const c = pal({ sun: '#fff0a8', sun2: '#ffd95e', sky: '#ffb45c', sky2: '#ff8a5c', sky3: '#f2604f', foam: '#d9f7e4', a: '#7fe0d0', b: '#35c7c0', c: '#25bac6', d: '#0c86a0', e: '#0d6390' });
  const edges = [-20, 96, 214, 330, 432, 560, 668, 790, 904, 1010, 1128, 1300], off = [0, 34, -14, 30, -20, 26, -10, 34, -22, 20, -26];
  const f = (x: number, y: number): RGB => {
    let i = 0; while (x >= edges[i + 1]!) i++;
    const X = x + (i % 2 ? 26 : 0), yy = y - off[i]! * 0.9;
    const wave = (k: number) => 378 + k * 94 + (58 - k * 5) * Math.sin((X / 1280) * TAU * 1.5 + 0.5 + k * 0.55) + 10 * Math.sin(X / 61 + k);
    if (yy < wave(0)) {
      const r = Math.hypot(x - 774, y - 214) + (i % 2 ? 16 : 0);
      return r < 172 ? c.sun : r < 262 ? c.sun2 : r < 398 ? c.sky : r < 566 ? c.sky2 : c.sky3;
    }
    if (yy < wave(0) + 20) return c.foam;
    let k = 0; while (k < 4 && yy > wave(k + 1)) k++;
    const far = i < 2 || i > 8 ? 1 : 0;
    return [c.a, c.b, c.c, c.d, c.e][Math.min(4, Math.max(0, k + (i % 2 ? 1 : 0) - 1 + far), i > 2 && i < 9 && k < 4 ? 2 : 4)]!; // shallow behind the symbol, deep at the sides
  };
  return { f, tone: streak(0.04, 11) };
};

// ─── Orrery: the dome from the reclining seats ──────────────────────────────
const orrery = (): Painter => {
  const c = pal({ core: '#fff1b8', gold: '#ffd15a', amber: '#ffab3d', pink: '#ffa3c4', lilac: '#d3b2ff', orchid: '#e05fb4', violet: '#8a4fd8', deep: '#5a35b8', night: '#40309c', rose: '#f0407e', blush: '#ffd0d2', pale: '#ead9ff' });
  // Each ring is an orbit with a day side and a night side: [outer radius, day, night, where day starts, how much is day].
  const rings: [number, RGB, RGB, number, number][] = [[96, c.core, c.core, 0, 1], [168, c.gold, c.core, 0.06, 0.5], [236, c.pink, c.blush, 0.3, 0.42], [304, c.lilac, c.pale, 0.72, 0.55], [372, c.pink, c.lilac, 0.02, 0.36], [446, c.orchid, c.lilac, 0.55, 0.3], [530, c.violet, c.orchid, 0.12, 0.62], [622, c.deep, c.violet, 0.86, 0.46], [2000, c.night, c.deep, 0.4, 0.5]];
  // [x, y, r, light, dark, stripe]
  const ps: [number, number, number, RGB, RGB, number][] = [[142, 232, 116, c.gold, c.rose, 0], [1118, 594, 150, c.amber, c.rose, 1], [1062, 128, 70, c.core, c.amber, 0], [236, 668, 82, c.pale, c.rose, 0], [396, 62, 40, c.gold, c.rose, 0]];
  const f = (x: number, y: number): RGB => {
    // Saturn-like ring in front of the big planet
    { const dx = x - 1118, dy = y - 594, a = -0.34, u = dx * Math.cos(a) + dy * Math.sin(a), v = -dx * Math.sin(a) + dy * Math.cos(a), q = Math.hypot(u / 238, v / 62), front = v > 0 || dx * dx + dy * dy > 150 * 150;
      if (front && q < 1 && q > 0.7) return q > 0.86 ? c.core : c.lilac; }
    for (const [px, py, r, a, b, s] of ps) {
      const dx = x - px, dy = y - py; if (dx * dx + dy * dy > r * r) continue;
      const lx = 640 - px, ly = 420 - py, ll = Math.hypot(lx, ly);
      const lit = Math.hypot(dx - (lx / ll) * r * 0.3, dy - (ly / ll) * r * 0.3) < r;
      if (s && lit) { const t = (dy * 0.94 + dx * 0.33) / r; return Math.abs(t + 0.42) < 0.13 || Math.abs(t - 0.22) < 0.1 ? c.gold : a; }
      return lit ? a : b;
    }
    let k = 0; while (Math.hypot(x - 640, y - (400 + 26 - k * 8)) > rings[k]![0]) k++;
    const [, day, night, a0, len] = rings[k]!, a = (Math.atan2(y - (426 - k * 8), x - 640) / TAU + 2 - a0) % 1;
    return a < len ? day : night;
  };
  return { f, tone: (x, y) => { const r = Math.hypot(x - 640, y - 420), a = Math.atan2(y - 420, x - 640), w = fbm(x / 210, y / 210, 21, 3) - 0.5; return 0.17 * w + 0.06 * (noise(r / 15 + w * 5, a * 2.2, 5) - 0.5); } };
};

// ─── Canopy: crowns from above, banded by height ────────────────────────────
const canopy = (): Painter => {
  const c = pal({ h6: '#f7f59a', h5: '#dcea55', h45: '#c6e34a', h4: '#a4d844', h35: '#84cc45', h3: '#66c044', h2: '#2ba052', h1: '#0f8060', h0: '#0c6468', path: '#ffe9b0', bad: '#ff5a36', bad2: '#ffa04a', bad3: '#d93a2c' });
  const r = rng(77), t: { x: number; y: number; r: number; h: number; p: number; n: number; bad: boolean }[] = [];
  for (let i = 0; i < 4000 && t.length < 60; i++) {
    const x = r() * 1400 - 60, y = r() * 920 - 60, e = Math.hypot((x - 640) / 640, (y - 400) / 400), R = 84 + 82 * (1 - clamp(e, 0, 1)) * r() + 40 * r();
    if (t.every((q) => Math.hypot(q.x - x, q.y - y) > (q.r + R) * 0.56)) t.push({ x, y, r: R, h: 0.94 - 0.4 * Math.pow(clamp(e, 0, 1.2), 1.7) + 0.1 * r(), p: r() * TAU, n: 5 + Math.floor(r() * 4), bad: false });
  }
  const trail = (y: number) => 1010 - 0.0 * y + 90 * Math.sin(y / 170 + 0.6) + 36 * Math.sin(y / 71);
  // Three crowns have beetle in them.
  for (const [bx, by] of [[190, 180], [1150, 640], [330, 700]] as const) { const q = t.filter((q) => !q.bad).sort((a, b) => Math.hypot(a.x - bx, a.y - by) - Math.hypot(b.x - bx, b.y - by))[0]!; q.bad = true; q.h = 0.9; }
  const f = (x: number, y: number): RGB => {
    if (Math.abs(x - trail(y)) < 17) return c.path;
    const wx = x + 26 * (fbm(x / 120, y / 120, 3, 2) - 0.5), wy = y + 26 * (fbm(x / 120, y / 120, 8, 2) - 0.5);
    // The floor is lit in the middle of the picture, where the leaf falls.
    const mid = 1 - smooth(0.6, 1.2, Math.hypot((x - 640) / 500, (y - 400) / 470)); let h = 0.12, sick = false;
    for (const q of t) {
      const dx = wx - q.x, dy = wy - q.y; if (dx * dx + dy * dy > q.r * q.r * 1.5) continue;
      const a = Math.atan2(dy, dx), d = Math.hypot(dx, dy) / (q.r * (1 + 0.045 * Math.sin(a * q.n + q.p) + 0.035 * Math.sin(a * (q.n + 4) + q.p * 3)));
      if (d < 1.06) { const v = q.h * (1 - 0.62 * Math.pow(d, 1.6)); if (v > h) { h = v; sick = q.bad; } }
    }
    if (!sick) h = mix(h, 0.56 + h * 0.46, mid);
    if (sick) return h > 0.8 ? c.path : h > 0.66 ? c.bad2 : h > 0.5 ? c.bad : c.bad3;
    return h > 0.94 ? c.h6 : h > 0.875 ? c.h5 : h > 0.8 ? c.h45 : h > 0.72 ? c.h4 : h > 0.635 ? c.h35 : h > 0.5 ? c.h3 : h > 0.38 ? c.h2 : h > 0.2 ? c.h1 : c.h0;
  };
  return { f, tone: (x, y) => 0.2 * (fbm(x / 150, y / 150, 31, 4) - 0.5) + 0.06 * (noise(x / 9, y / 9, 4) - 0.5) };
};

// ─── Plumb: everything leans, except the line ───────────────────────────────
const plumb = (): Painter => {
  const c = pal({ straw: '#ffeb9c', lemon: '#ffd447', tang: '#ff9d2e', orange: '#ff7a1c', brick: '#dd4a2a', rust: '#b9371f', peach: '#ffcf9f', apri: '#ffb45e', sky: '#b5dcf2', steel: '#4f9add', deep: '#2b6cbf' });
  // Two leaning blocks a side. Each: lean, distance from the line, bay width, storey, walls, slab, window.
  type Block = [number, number, number, number, RGB, RGB, RGB, RGB];
  const near = (L: boolean): Block => (L ? [0.12, 0, 177, 176, c.peach, c.apri, c.lemon, c.sky] : [-0.085, 0, 189, 196, c.apri, c.peach, c.lemon, c.sky]);
  const mid = (L: boolean): Block => (L ? [0.2, 372, 190, 214, c.orange, c.brick, c.lemon, c.steel] : [-0.17, 398, 190, 206, c.brick, c.orange, c.tang, c.steel]);
  const back: Block = [0, 0, 190, 200, c.steel, c.deep, c.sky, c.lemon];
  const f = (x: number, y: number): RGB => {
    const half = 22 + y * 0.092; // the true line, opening like light under a door
    if (Math.abs(x - 640) < half) return Math.abs(x - 640) < half * 0.42 ? c.straw : c.lemon;
    const L = x < 640, g = Math.abs(x - 640) - 30, at = (b: Block) => { const a = Math.abs(b[0]); return [(g - b[1]) * Math.cos(a) - (800 - y) * Math.sin(a), (g - b[1]) * Math.sin(a) + (800 - y) * Math.cos(a)] as const; };
    // One brace a side, from the ground to the line.
    const br = L ? g - (y - 270) * 1.02 : g - (y - 420) * 1.42;
    if (Math.abs(br) < (L ? 36 : 44)) return c.steel;
    let b = near(L), [u, v] = at(b); const wide = L ? 354 : 378;
    if (u > wide) { b = mid(L); [u, v] = at(b); if (u > 480 || u < 0) { b = back; u = g; v = 800 - y; } }
    u = Math.max(0, u);
    const fl = Math.floor(v / b[3]), vv = v / b[3] - fl, bay = Math.floor(u / b[2]), uu = u / b[2] - bay;
    if (vv < 0.13) return b[6];
    const win = (fl + bay) % 2 === 1 && uu > 0.26 && uu < 0.74 && vv > 0.36 && vv < 0.87;
    if (win) return (fl * 3 + bay * 5) % 7 === 3 ? b[6] : b[7];
    return (fl + bay) % 2 ? b[4] : b[5];
  };
  return { f, tone: streak(Math.PI / 2, 41, 0.1) };
};

// ─── Overture: rows of seats, seen from the stage ───────────────────────────
const overture = (): Painter => {
  const c = pal({ gold: '#ffe48a', gold2: '#ffc53a', blush: '#ffd3cf', pink: '#ffa9b4', rose: '#ff7f95', red: '#f0395a', crim: '#cf1f48', wine: '#9e1741', plum: '#7f1748' });
  const cx = 640, cy = 905, R0 = 214, rows = 11, gap = 78;
  const shade = [c.gold, c.gold, c.blush, c.pink, c.blush, c.pink, c.rose, c.red, c.red, c.crim, c.crim, c.wine];
  const sold = new Set(['2:-3', '4:5', '6:-4', '6:-5', '7:3', '8:-9', '5:-7', '9:8', '3:4', '9:-3']);
  const seat = (x: number, y: number, k: number) => {
    // Row k: an arc with a rounded back for each seat. Returns 0 outside, 1 cushion, 2 back edge.
    const r = Math.hypot(x - cx, y - cy), a = Math.atan2(x - cx, cy - y), top = R0 + k * gap, n = 118 / top, i = Math.round(a / n - (k % 2) * 0.5), m = (a - (i + (k % 2) * 0.5) * n) * top;
    const edge = top - 40 + Math.sqrt(Math.max(0, 60 * 60 - m * m)) * 0.75;
    return { hit: r < edge, rim: r > edge - 15, i, r, a };
  };
  const f = (x: number, y: number): RGB => {
    const spot = Math.hypot(x - 640, y - 408);
    for (let k = 0; k <= rows; k++) {
      const s = seat(x, y, k); if (!s.hit) continue;
      if (sold.has(`${k}:${s.i}`)) return s.rim ? c.gold : c.gold2;
      let q = Math.min(k, shade.length - 1); const out = Math.abs(s.a) > 0.6 ? 1 : 0;
      if (spot > 392) q = Math.max(q, 6) + out; else q = Math.min(q, 5);
      const col = shade[Math.min(11, q)]!;
      if (s.rim) return q <= 1 ? c.gold2 : q <= 5 ? c.rose : q <= 7 ? c.pink : c.rose;
      return col;
    }
    return spot > 392 ? c.plum : c.pink;
  };
  return { f, tone: (x, y) => { const r = Math.hypot(x - cx, y - cy), a = Math.atan2(x - cx, cy - y), w = fbm(x / 190, y / 190, 51, 3) - 0.5; return 0.15 * w + 0.06 * (noise(a * 60 + w * 4, r / 240, 6) - 0.5); } };
};

// ─── Kiln: four glazes running down one pot ─────────────────────────────────
const kiln = (): Painter => {
  const c = pal({ rust: '#c4501c', honey: '#f5a430', cob: '#2350cf', cob2: '#1a3ba8', az: '#7cbcff', az2: '#5a9ff6', ice: '#bfe6fb', ice2: '#7cc4f4', cel: '#b9ecd2', cel2: '#6fd0b8', clay: '#f7cfa6', clay2: '#eeb183' });
  const r = rng(5);
  // base height, drip count, longest run, body colour, pooled edge colour
  const mk = (base: number, n: number, run: number, a: RGB, b: RGB, pool: number, calm = 1) => {
    const d: [number, number, number][] = []; let x = -90;
    for (let i = 0; i < n; i++) { const w = 24 + r() * 30; x += w + 12 + r() * ((2 * 1460) / n - 72); d.push([x, base + run * Math.pow(r(), 1.2) * (calm < 1 && Math.abs(x - 640) < 330 ? calm : 1), w]); x += w; }
    return { base, d, a, b, pool };
  };
  const ls = [mk(30, 12, 190, c.cob, c.cob2, 26, 0.12), mk(150, 11, 200, c.az, c.az2, 24), mk(350, 10, 210, c.ice, c.ice2, 24), mk(548, 11, 130, c.cel, c.cel2, 22)];
  const at = (l: (typeof ls)[number], x: number, y: number) => {
    let s = y - l.base - 12 * Math.sin(x / 130 + l.base);
    if (y < l.base - 70) return s;
    for (const [dx, dy, dw] of l.d) { if (Math.abs(x - dx) > dw + 60) continue; const w = dw * (0.7 + 0.3 * smooth(l.base, dy, y)); s = smin(s, Math.hypot(x - dx, Math.max(0, y - dy)) - w, 52); }
    return s;
  };
  const f = (x0: number, y0: number): RGB => {
    // The bands bend and the drips spread as they would round the belly of a pot.
    const q = (x0 - 640) / 640, t = y0 / 800, y = y0 + 54 * q * q - 8, x = 640 + (x0 - 640) / (0.84 + 0.22 * Math.sin(Math.PI * Math.min(1, t * 1.02 + 0.05)));
    for (const l of ls) if (at(l, x, y) < 0) return at(l, x, y + l.pool) > 0 ? l.b : l.a;
    if (y > 772) return c.rust;
    if (y > 734) return c.honey;
    return Math.floor((y + 4 * Math.sin(x / 210)) / 30) % 2 ? c.clay : c.clay2;
  };
  return { f, tone: (x, y) => { const w = fbm(x / 160, y / 260, 61, 4) - 0.5; return 0.19 * w + 0.07 * (noise(x / 11 + w * 6, y / 210, 8) - 0.5); } };
};

export const GLASS = { tidemark: tidemark(), orrery: orrery(), canopy: canopy(), plumb: plumb(), overture: overture(), kiln: kiln() };
