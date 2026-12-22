/** Kiln: glazed pots under one lamp, and the tile comparison. */
import { GLASS } from './glass';
import { clamp, embed, fbm, H, INK, L, Ln, mix, noise, over, paint, png, R, save, smooth, STONE, STONE3, svg, T, tw, W, type RGB, unlin } from './kit';
import { add, bake, dot, fres, ggx, lens, march, mul, near, norm, normal, occ, plus, refl, render, scale, shadow, starts, v, wrapBake, type V } from './render';

export const symbol = 'pot', glass = GLASS.kiln;
const lerp = (a: RGB, b: RGB, t: number): RGB => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const CLAY = L('#d9a273'), RUST = L('#9a3d14'), HONEY = L('#cf7f2a'), SKY = L('#6fb4ea'), AZ = L('#2f78d8'), COB = L('#173a9e'), DEEP = L('#10246b');
/** Iron blue: what a given thickness of glaze looks like. 0 bare edge, 1 a deep pool. */
const iron = (t: number): RGB => t < 0.16 ? lerp(RUST, HONEY, smooth(0.02, 0.16, t)) : t < 0.34 ? lerp(HONEY, SKY, smooth(0.16, 0.34, t)) : t < 0.6 ? lerp(SKY, AZ, smooth(0.34, 0.6, t)) : t < 0.82 ? lerp(AZ, COB, smooth(0.6, 0.82, t)) : lerp(COB, DEEP, smooth(0.82, 1.1, t));
/** The studio: a pale room, one tall soft lamp on the left, a dark floor line. */
const room = (d: V): RGB => {
  const up = 0.34 + 0.3 * smooth(-0.3, 0.9, d[1]), a = Math.atan2(d[0], d[2]) / Math.PI; // -0.5 is left
  const lamp = smooth(0.13, 0.1, Math.abs(a + 0.56)) * smooth(-0.08, 0.02, d[1]) * smooth(0.86, 0.78, d[1]) * (Math.abs(((a + 0.56) / 0.26) % 1) < 0.02 || Math.abs(d[1] - 0.36) < 0.012 ? 0.25 : 1);
  const back = smooth(0.09, 0.05, Math.abs(a - 0.62)) * smooth(0.0, 0.1, d[1]) * smooth(0.7, 0.5, d[1]) * 0.5;
  return [up * 0.98 + lamp * 7 + back, up * 0.95 + lamp * 6.7 + back, up * 0.9 + lamp * 6.1 + back * 1.05];
};
const glaze = (n: V, d: V, base: RGB, key: V, sh: number, ao: number, wet: number, rough = 0.12): RGB => {
  const nl = Math.max(0, dot(n, key)), sky = 0.5 + 0.5 * n[1], bounce = Math.max(0, -n[1] * 0.5 + 0.35);
  let c = mul(base, [2.5 * nl * sh + ao * (0.34 * sky + 0.14 * bounce), 2.36 * nl * sh + ao * (0.34 * sky + 0.12 * bounce), 2.12 * nl * sh + ao * (0.36 * sky + 0.09 * bounce)]);
  if (wet > 0) { const f = fres(n, d, 0.05) * wet, r = refl(d, n), e = room(r); c = plus(scale(c, 1 - f), e, f * (0.35 + 0.65 * ao)); c = plus(c, [1, 0.96, 0.88], ggx(n, d, key, rough) * sh * wet * 0.5); }
  return c;
};

/** Sweep a half profile (radius, height) into a hollow pot with walls of thickness w. */
const wall = (out: [number, number][], w: number): [number, number][] => [[0, out[0]![1]], ...out, ...out.slice().reverse().filter(([, y]) => y > out[0]![1] + w * 1.6).map(([r, y]) => [Math.max(0.01, r - w), y] as [number, number]), [0, out[0]![1] + w * 1.6]];
const sm = (p: [number, number][], n = 6) => { const o: [number, number][] = []; for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < n; k++) { const t = k / n, a = p[Math.max(0, i - 1)]!, b = p[i]!, c = p[i + 1]!, d = p[Math.min(p.length - 1, i + 2)]!, g = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); o.push([g(0), g(1)]); } return [...o, p[p.length - 1]!]; };

export const g1 = async () => {
  const prof = sm([[0.36, 0], [0.4, 0.05], [0.58, 0.32], [0.735, 0.72], [0.7, 1.1], [0.47, 1.43], [0.315, 1.6], [0.3, 1.75], [0.37, 1.9], [0.385, 1.93]]);
  const pr = bake(wall(prof, 0.045), 0, -0.1, 1, 2.05, 420), cup = bake(wall(sm([[0.19, 0], [0.24, 0.03], [0.33, 0.2], [0.35, 0.42], [0.36, 0.5]]), 0.03), 0, -0.05, 0.5, 0.6, 300);
  const tb = wrapBake((a0, y) => {
    const a = a0 * 0.9, run = fbm(a * 5.5, y * 0.55, 3, 3);
    const c = a * 6.2, i = Math.round(c), drop = 0.03 + 0.17 * Math.pow(noise(i * 7.3, 1.5, 6), 1.6), foot = 0.33 - drop * Math.pow(Math.max(0, Math.cos((c - i) * Math.PI)), 0.55) + 0.03 * (noise(a * 3, 4, 9) - 0.5); // where the runs stop
    const g = smooth(foot - 0.012, foot + 0.02, y); if (g <= 0) return 0;
    const pool = smooth(foot + 0.12, foot + 0.015, y) * 0.42, lip = smooth(0.09, 0.0, 1.93 - y) * 0.75, neck = smooth(0.1, 0.0, Math.abs(y - 1.62)) * 0.12, sh = smooth(1.55, 1.2, y);
    return g * clamp(0.36 + 0.26 * sh + (run - 0.5) * 0.7 + pool + neck - lip + 0.1 * smooth(1.1, 0.5, y) + (noise(a * 60, y * 40, 8) - 0.5) * 0.05, 0.02, 1.1);
  }, 0, 2), th = (x: number, y: number, z: number) => tb(Math.atan2(z, x), y);
  const pot = (x: number, y: number, z: number) => { const r = Math.hypot(x, z), d = pr(r, y); return d > 0.06 ? d - 0.022 : d - 0.02 * mix(th(x, y, z), 1, smooth(0.03, 0.06, d)) + 0.0017 * Math.sin(y * 66 + Math.atan2(z, x)); };
  const cu = (x: number, y: number, z: number) => cup(Math.hypot(x - 0.98, z - 0.5), y);
  const f = (x: number, y: number, z: number) => Math.min(pot(x, y, z), cu(x, y, z), y, z + 1.35);
  const cam = lens({ eye: v(0.35, 1.5, 6.2), at: v(0.35, 0.93, 0), fov: 24.5, shift: [0.18, 0] }, W, H), key = norm(v(-0.78, 0.62, 0.55)), eye = v(0.35, 1.5, 6.2);
  const from = starts(f, eye, cam.ray, W, H, 4, 14, 0.9);
  const im = render(W, H, (px, py) => {
    const d = cam.ray(px, py), t = march(f, eye, d, from(px, py), 14, 140, 0.9), p = add(eye, d, t), [x, y, z] = p, dp = pot(x, y, z), dc = cu(x, y, z);
    const n = normal(f, p, 0.0022), isPot = dp < 0.006, isCup = dc < 0.006;
    const sh = near(p, key, v(0, 0.97, 0), 1.2) || near(p, key, v(0.98, 0.25, 0.5), 0.5) ? shadow(f, add(p, n, 0.01), key, 5, 0.07) : 1, ao = 0.24 + 0.76 * occ(f, p, n, 0.4);
    if (isPot || isCup) {
      const inside = isPot ? Math.hypot(x, z) < 0.33 && y > 1.6 && dot(n, v(x, 0, z)) < 0 : false;
      const k = isPot ? (inside ? 0.8 : th(x, y, z)) : 0.36 + 0.3 * fbm(x * 6, y * 3, 5, 3) + 0.3 * smooth(0.16, 0.05, y) - 0.6 * smooth(0.04, 0, 0.5 - y);
      if (k <= 0.004 || (isCup && y < 0.045)) { const g = 0.86 + 0.28 * noise(x * 90, y * 90, 2) * noise(z * 70, y * 40, 4) + 0.1 * Math.sin(y * 90) * 0.4; return glaze(n, d, scale(CLAY, g), key, sh, ao, 0); }
      const sp = noise(x * 46, y * 46 + z * 46, 12) > 0.86 ? 0.55 : 1;
      return glaze(n, d, isPot ? scale(iron(k), 0.75 + 0.25 * sp) : scale(lerp(HONEY, L('#f0c27a'), clamp(k)), 0.8 + 0.2 * sp), key, sh, ao, 1);
    }
    const w = 0.97 + 0.05 * fbm(x * 3, (y + z) * 3, 3, 4);
    const base: RGB = scale(L('#d9d1c3'), w), nl = Math.max(0, dot(n, key));
    // Light that came through the lip of the pot tints its shadow a little blue.
    return mul(base, [1.25 * nl * sh + 0.36 * ao, 1.2 * nl * sh + 0.37 * ao, 1.1 * nl * sh + 0.4 * ao]);
  }, 9);
  // Firing controls, on the clear side of the wall.
  const X = 1084, Y = 96, w = 420; let s = R(X, Y, w, 808, STONE, 6);
  s += T(X + 36, Y + 66, 'Iron blue', 44, { w: 700 }) + T(X + 36, Y + 104, 'Shoulder vase, 31 cm', 22, { f: '#565c6b' });
  s += T(X + 36, Y + 176, '1,260 °C', 62, { w: 760 }) + T(X + w - 36, Y + 176, 'Cone 9', 24, { w: 600, a: 'e' });
  for (let i = 0; i < 58; i++) { const t = i / 57, c = iron(0.04 + 0.92 * (1 - Math.abs(t - 0.62) * 1.25)); s += R(X + 36 + i * 6, Y + 208, 6.3, 34, '#' + c.map((q) => Math.round(unlin(q)).toString(16).padStart(2, '0')).join('')); }
  const kx = X + 36 + 348 * ((1260 - 1180) / 120);
  s += R(kx - 5, Y + 198, 10, 54, INK, 3) + T(X + 36, Y + 276, '1,180', 20, { f: '#565c6b' }) + T(X + w - 36, Y + 276, '1,300', 20, { f: '#565c6b', a: 'e' });
  s += T(X + 36, Y + 340, 'Recipe', 26, { w: 700 }) + T(X + w - 36, Y + 340, 'parts of 100', 20, { f: '#565c6b', a: 'e' });
  ([['Potash feldspar', '43.0', '#eeb183'], ['Silica', '24.5', '#bfe6fb'], ['Whiting', '17.0', '#f1d9b4'], ['Kaolin', '7.5', '#ffffff'], ['Red iron oxide', '6.5', '#c4501c'], ['Cobalt carbonate', '1.5', '#2350cf']] as const).forEach(([a, b, c], i) => { const y = Y + 384 + i * 44; s += R(X + 36, y - 17, 20, 20, c, 3, `stroke="${INK}" stroke-opacity=".25"`) + T(X + 70, y, a, 23) + T(X + w - 36, y, b, 23, { w: 600, a: 'e' }) + Ln(X + 36, y + 14, X + w - 36, y + 14, STONE3, 1.5); });
  s += T(X + 36, Y + 672, 'Kiln', 23) + T(X + w - 36, Y + 672, 'Gas, reduction', 23, { w: 600, a: 'e' });
  s += R(X + 36, Y + 706, w - 72, 66, '#2350cf', 5) + T(X + w / 2, Y + 748, 'Fire it again', 26, { w: 650, f: '#fff', a: 'm' });
  await save('g1', await over(im, svg(s)), 54);
};

export const g2 = async () => {
  // A carved bowl, close. Glaze thins over every ridge and collects in every cut.
  const prof = sm([[0.5, 0], [0.56, 0.1], [0.86, 0.32], [1.14, 0.72], [1.26, 1.16], [1.27, 1.3]]), pr = bake(wall(prof, 0.24), 0, -0.1, 1.45, 1.45, 420);
  const cb = wrapBake((a, y) => {
    const t = smooth(0.2, 0.34, y) * smooth(1.13, 1.02, y);
    if (t <= 0) return 0.5 * Math.max(Math.exp(-Math.pow((y - 1.15) / 0.024, 2)), Math.exp(-Math.pow((y - 0.19) / 0.02, 2)));
    const u = ((a * 34) / (Math.PI * 2) + 1.9 * Math.pow(1.15 - y, 1.5) * 1.2) % 1, w = Math.abs(((u + 1) % 1) - 0.5) * 2; // 0 in the cut, 1 on the ridge
    return Math.max(t * Math.pow(1 - w * w, 1.7), 0);
  }, 0, 1.35, 2600, 700), cut = (x: number, y: number, z: number) => cb(Math.atan2(z, x), y);
  const R0 = (y: number) => { let i = 1; while (i < prof.length - 1 && prof[i]![1] < y) i++; const a = prof[i - 1]!, b = prof[i]!; return mix(a[0], b[0], clamp((y - a[1]) / (b[1] - a[1] || 1))); };
  const bowl = (x: number, y: number, z: number) => { const d = pr(Math.hypot(x, z), y); return d > 0.14 || Math.hypot(x, z) < R0(y) - 0.12 ? d : d + 0.052 * cut(x, y, z) * smooth(0.14, 0.06, d); };
  const f = (x: number, y: number, z: number) => Math.min(bowl(x, y, z), y);
  const eye = v(-0.5, 1.35, 4.0), cam = lens({ eye, at: v(-0.02, 0.66, 0.6), fov: 20 }, W, H), key = norm(v(-0.9, 0.5, 0.42));
  const from = starts(f, eye, cam.ray, W, H, 2, 9, 0.7);
  const im = render(W, H, (px, py) => {
    const d = cam.ray(px, py), t = march(f, eye, d, from(px, py), 9, 120, 0.75), p = add(eye, d, t), [x, y, z] = p;
    if (t >= 9) return scale(L('#d8cfbf'), 0.62 + 0.25 * (1 - py / H));
    const n = normal(f, p, 0.003), sh = near(p, key, v(0, 0.65, 0), 1.5) ? shadow(f, add(p, n, 0.012), key, 4, 0.09) : 1, ao = 0.26 + 0.74 * occ(f, p, n, 0.22);
    if (bowl(x, y, z) < y) {
      const a = Math.atan2(z, x), c = cut(x, y, z), inside = Math.hypot(x, z) < 1.2 && dot(n, v(x, 0, z)) < 0 && y > 0.4;
      const foot = 0.115 + 0.05 * (fbm(a * 11, 2, 4, 2) - 0.5), g = smooth(foot - 0.008, foot + 0.012, y);
      if (g < 0.5 && !inside) return glaze(n, d, scale(CLAY, 0.85 + 0.3 * noise(x * 80, y * 90, 2) * noise(z * 60, y * 50, 5)), key, sh, ao, 0);
      const lip = smooth(0.075, 0.01, 1.3 - y);
      const k = inside ? 0.62 + 0.3 * smooth(1.2, 0.7, y) - lip * 0.6 : clamp(0.13 + 0.8 * Math.pow(c, 0.8) + 0.22 * smooth(foot + 0.1, foot + 0.01, y) + (fbm(a * 14, y * 5, 3, 3) - 0.5) * 0.26 - lip * 0.5 + 0.3 * smooth(0.98, 1.06, y) * smooth(0.5, 0.1, c) + (y < 0.22 ? 0.35 : 0), 0.02, 1.08);
      const sp = noise(x * 60, y * 60 + z * 60, 12) > 0.88 ? 0.8 : 1;
      // Pools level the surface out, so the shine there is broader.
      return glaze(n, d, scale(iron(k), sp), key, sh, ao, 1, 0.1 + 0.08 * k);
    }
    const nl = Math.max(0, dot(n, key)), w = 0.95 + 0.09 * fbm(x * 4, z * 4, 3, 4);
    return mul(scale(L('#d8cfbf'), w), [1.55 * nl * sh + 0.34 * ao, 1.5 * nl * sh + 0.35 * ao, 1.38 * nl * sh + 0.38 * ao]);
  }, 9);
  await save('g2', im, 56);
};

/** One flat test tile: a pressed grid at the top, glaze over it, bare clay at the foot. */
const tile = (w: number, h: number, seed: number, shift: number, lamp: number) => {
  const thick = (x: number, y: number) => {
    const e = Math.min(x, 1 - x, y * 1.3), foot = 0.885 + 0.07 * (fbm(x * 5, 2, seed, 2) - 0.5) + 0.045 * Math.pow(noise(x * 9, 5, seed + 2), 3);
    if (y > foot) return -1;
    const g = y > 0.14 && y < 0.44 && x > 0.12 && x < 0.88 ? Math.pow(Math.max(Math.abs(Math.sin((x - 0.12) * Math.PI * (7 / 0.76))), Math.abs(Math.sin((y - 0.14) * Math.PI * (3 / 0.3)))) , 14) * -0.42 + 0.17 : 0;
    return clamp(0.5 + shift + g - 0.5 * smooth(0.05, 0.0, e) + 0.4 * smooth(0.06, 0.0, foot - y) + (fbm(x * 5, y * 2.1, seed + 5, 4) - 0.5) * 0.62 + 0.12 * smooth(0.4, 0.9, y) + (noise(x * 90, y * 90, seed) - 0.5) * 0.06, 0.02, 1.08);
  };
  return paint(w, h, (x, y) => {
    const t = thick(x, y), q = 0.006, nx = (thick(x + q, y) - thick(x - q, y)) * 1.1, ny = (thick(x, y + q) - thick(x, y - q)) * 1.1;
    let c: RGB = t < 0 ? scale(CLAY, 0.88 + 0.22 * noise(x * 140, y * 140, seed)) : iron(t);
    const l = clamp(1 + (nx * 0.55 + ny * 0.45) * -0.55, 0.55, 1.5) * (1.04 - 0.16 * x - 0.08 * y) * lamp;
    c = scale(c, l);
    if (t > 0) { const g = smooth(0.05, 0.0, Math.abs(x + y * 0.24 - 0.33 - nx * 0.1 + ny * 0.08)) * 0.13; c = plus(c, [1, 0.97, 0.92], g); }
    return [unlin(clamp(c[0])), unlin(clamp(c[1])), unlin(clamp(c[2]))];
  }, undefined, 2, 1, 1);
};
export const g3 = async () => {
  const dim = '#565c6b';
  let s = R(0, 0, W, H, STONE) + T(64, 92, 'Is it honest?', 44, { w: 720 }) + T(64, 130, 'Iron blue, 1,260 °C, gas reduction', 24, { f: dim });
  s += T(W - 64, 92, '96.8% match', 44, { w: 720, a: 'e', f: '#2350cf' }) + T(W - 64, 130, 'colour difference 1.4, too small to see', 24, { f: dim, a: 'e' });
  const big = 470, y0 = 176;
  const shade = (x: number, y: number, w: number, h: number) => `<rect x="${x + 14}" y="${y + 16}" width="${w}" height="${h}" fill="#7d7462" opacity=".5" filter="url(#s)"/>`;
  s = `<defs><filter id="s" x="-20%" y="-20%" width="150%" height="150%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="12"/></filter><clipPath id="r"><rect x="64" y="${y0}" width="720" height="${big}" rx="5"/></clipPath><clipPath id="q"><rect x="816" y="${y0}" width="720" height="${big}" rx="5"/></clipPath></defs>` + s;
  // Left: the shader, on the page's own ground. Right: the photograph, on the grey card it was shot against.
  s += R(64, y0, 720, big, '#dfe9ef', 5) + R(816, y0, 720, big, '#b9b6ae', 5);
  const a = await embed(tile(330, 400, 21, 0.02, 1), 260, y0 + 34, 330, 400, ''), b = await embed(tile(330, 400, 58, 0.045, 0.94), 1010, y0 + 34, 330, 400, 'transform="rotate(-1.4 1175 410)"');
  s += `<g clip-path="url(#r)">${shade(260, y0 + 34, 330, 400)}${a}</g><g clip-path="url(#q)">${shade(1010, y0 + 34, 330, 400)}${b}`;
  // Ruler and grey patches, as on any catalogue photograph
  s += R(1392, y0 + 34, 66, 400, '#f4f1ea', 2); for (let i = 0; i <= 40; i++) s += R(1392, y0 + 33 + i * 10, i % 5 ? 14 : 28, 2, INK); for (let i = 1; i < 8; i++) s += T(1450, y0 + 40 + i * 50, String(i), 20, { a: 'e' });
  ['#1d2436', '#5a6070', '#9a9ea8', '#d5d6d8', '#ffffff'].forEach((c, i) => (s += R(866, y0 + 134 + i * 60, 60, 60, c)));
  s += '</g>';
  const tag = (x: number, a: string, b: string) => { const w = Math.max(tw(a, 24, { w: 680 }), tw(b, 20)) + 36; return R(x, y0 + big - 88, w, 88, STONE) + T(x + 18, y0 + big - 50, a, 24, { w: 680 }) + T(x + 18, y0 + big - 20, b, 20, { f: dim }); };
  s += tag(64, 'Shader', 'drawn just now') + tag(816, 'Tile 412 of 600', 'photographed 9 March 2023');
  s += T(64, 706, 'The next nearest', 27, { w: 700 }) + T(W - 64, 706, 'colour difference from the shader', 21, { f: dim, a: 'e' });
  const near: [string, string, number, number][] = [['Tile 409', '2.1', 33, -0.02], ['Tile 415', '2.6', 71, 0.12], ['Tile 188', '3.4', 14, -0.09], ['Tile 420', '4.0', 90, 0.19], ['Tile 377', '5.2', 45, -0.16], ['Tile 091', '6.3', 102, 0.28], ['Tile 372', '7.7', 63, -0.24]];
  const gw = (W - 128 - 6 * 20) / 7;
  for (let i = 0; i < 7; i++) { const [n, dE, sd, sh] = near[i]!, x = 64 + i * (gw + 20); s += await embed(tile(192, 176, sd, sh, 0.97), x, 730, gw, 172); s += T(x, 938, n, 22, { w: 600 }) + T(x + gw, 938, dE, 22, { a: 'e', f: dim }); }
  await save('g3', png(svg(s)), 58);
};
