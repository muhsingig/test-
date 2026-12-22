/** Orrery: the full dome, the phone that steers it, and what a school group does to Saturn. */
import { GLASS } from './glass';
import { C, clamp, D, fbm, H, hash, L, mix, noise, over, R, rng, S, save, smooth, STONE, svg, T, toHex, tw, unlin, W, type Pic, type RGB } from './kit';
import { handset } from './handset';
import { add, dot, film, lens, march, mul, norm, plus, render, scale, starts, v, type V } from './render';

export const symbol = 'orbit', glass = GLASS.orrery;
const lerp = (a: RGB, b: RGB, t: number): RGB => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const AMB = L('#ff9d2e'), NIGHT = L('#251b66');

/** Eight bodies: surface colour from a unit point on the sphere (y is the axis). */
const BODIES: { name: string; hue: string; f: (x: number, y: number, z: number) => RGB }[] = [
  { name: 'Mercury', hue: '#c9b6d9', f: (x, y, z) => scale(L('#b9a3c9'), 0.65 + 0.7 * fbm(x * 5 + 9, y * 5 + z * 4, 3, 4)) },
  { name: 'Venus', hue: '#ffd98c', f: (x, y, z) => lerp(L('#ffe3a0'), L('#e8963e'), smooth(0.35, 0.68, fbm(x * 1.6 + y * 1.4, y * 5 + z, 5, 4))) },
  { name: 'Earth', hue: '#7fb4ff', f: (x, y, z) => { const c = fbm(x * 2.3 + 4, y * 2.3 + z * 1.9, 14, 5), w = fbm(x * 3 + y * 2, y * 6 + z * 2, 21, 4); return lerp(c > 0.52 ? L('#58b98a') : L('#2f63d8'), [0.95, 0.95, 1], smooth(0.54, 0.68, w)); } },
  { name: 'Mars', hue: '#ff7a5c', f: (x, y, z) => lerp(lerp(L('#e0532f'), L('#8f2c2c'), smooth(0.4, 0.65, fbm(x * 2.6, y * 2.6 + z * 2, 8, 5))), [1, 0.93, 0.9], smooth(0.9, 0.94, y)) },
  { name: 'Jupiter', hue: '#ffab5e', f: (x, y, z) => jupiter(x, y, z) },
  { name: 'Saturn', hue: '#ffd15a', f: (x, y, z) => lerp(L('#ffd98a'), L('#d98a3c'), smooth(0.35, 0.7, noise(y * 9 + 0.12 * fbm(x * 3, z * 3, 4, 3), 3, 2))) },
  { name: 'Uranus', hue: '#9fe6e0', f: (x, y) => lerp(L('#9fe6e0'), L('#5fbcc9'), smooth(-0.6, 0.8, y + x * 0.1)) },
  { name: 'Neptune', hue: '#6f8bff', f: (x, y, z) => lerp(L('#5470f2'), L('#93b2ff'), smooth(0.55, 0.75, fbm(x * 2, y * 7 + z, 9, 4))) },
];
function jupiter(x: number, y: number, z: number): RGB {
  const a = Math.atan2(z, x), w = fbm(a * 5, y * 9, 31, 4) - 0.5, q = y * 5.4 + w * 0.42 + 0.1 * Math.sin(a * 9 + y * 20), b = noise(q * 1.25 + 7, 1, 5), s = noise(q * 4 + w * 3, a * 0.8, 6);
  let c = lerp(L('#ffe7c2'), L('#e27a35'), smooth(0.36, 0.62, b)); c = lerp(c, L('#b3452f'), smooth(0.62, 0.86, b)); c = scale(c, 0.86 + 0.28 * s);
  const u = ((a + 2.0) * Math.sqrt(Math.max(0, 1 - y * y))) / 0.26, k = (y + 0.36) / 0.125, e = Math.hypot(u, k); if (e < 1.25) c = lerp(c, lerp(L('#f0407e'), L('#ff8a6a'), (Math.sin(e * 11 + Math.atan2(k, u)) + 1) / 2), smooth(1.25, 0.95, e));
  return c;
}

// ─── Two hundred hands ──────────────────────────────────────────────────────
export const g1 = async () => {
  const eye = v(0, 1.35, 7.6), cam = lens({ eye, at: v(0, 6.6, -2.4), fov: 78 }, W, H), DR = 9.6;
  // Where the bodies hang, in pixels, then thrown on to the dome
  const sun: [number, number] = [806, 318], place: [number, number, number][] = [[700, 366, 17], [930, 262, 28], [1004, 412, 31], [566, 250, 24], [1236, 236, 92], [330, 330, 74], [1446, 452, 42], [150, 520, 44]];
  const orbit = (k: number) => { const [px, py] = place[k]!, dx = px - sun[0], dy = py - sun[1], c = Math.cos(-0.1), s = Math.sin(-0.1), u = dx * c + dy * s, w = (-dx * s + dy * c) / 0.42; return Math.hypot(u, w); };
  const orb = place.map((_, k) => orbit(k));
  const im = render(W, H, (px, py) => {
    const d = cam.ray(px, py), b = dot(eye, d), q = -b + Math.sqrt(b * b - dot(eye, eye) + DR * DR), p = add(eye, d, q), el = Math.asin(clamp(p[1] / DR, -1, 1)), az = Math.atan2(p[0], -p[2]);
    if (el < 0.055) { const e = smooth(-0.12, 0.05, el); return lerp(scale(NIGHT, 0.45), lerp(L('#5b2b86'), L('#e0559a'), smooth(0.02, 0.055, el)), e); }
    const fold = fbm(az * 1.8 + 3, el * 3.1, 4, 5), milky = Math.exp(-Math.pow((el - 0.72 - 0.42 * Math.sin(az * 1.1 + 0.5)) / 0.23, 2)) * smooth(0.36, 0.7, fold);
    let c = lerp(lerp(L('#8a3fae'), L('#4a2fa6'), smooth(0.05, 0.5, el)), L('#2b2078'), smooth(0.45, 1.3, el)); c = plus(c, L('#e58ad8'), milky * 0.34); c = scale(c, 0.9 + 0.2 * fold);
    { const g = 1 / (1 + Math.pow(Math.hypot(px - sun[0], (py - sun[1])) / 95, 2.2)); c = plus(c, L('#ff9a5a'), g * 0.75); }
    // Seams of the projection panels
    { const s1 = Math.abs(((el / 0.196) % 1) - 0.5), s2 = Math.abs((((az / (Math.PI * 2)) * 48 + 100) % 1) - 0.5); if (s1 > 0.492 || s2 > 0.5 - 0.0035 / Math.max(0.1, Math.cos(el))) c = scale(c, 0.86); }
    { const st = hash(Math.floor(px / 5), Math.floor(py / 5), 7); if (st > 0.993) { const cx = (Math.floor(px / 5) + 0.5) * 5, cy = (Math.floor(py / 5) + 0.5) * 5, k = smooth(1.9, 0.5, Math.hypot(px - cx, py - cy) / (0.5 + (st - 0.993) * 120)); c = plus(c, [1, 0.94, 1], k * 0.75); } }
    // Orbits
    { const dx = px - sun[0], dy = py - sun[1], cs = Math.cos(-0.1), sn = Math.sin(-0.1), u = dx * cs + dy * sn, w = (-dx * sn + dy * cs) / 0.42, r = Math.hypot(u, w), gr = Math.hypot(u / r, w / r / 0.42); for (let k = 0; k < 8; k++) { const e = Math.abs(r - orb[k]!) / gr; if (e < 1.7) c = plus(c, L(BODIES[k]!.hue), 0.55 * smooth(1.7, 0.6, e)); } }
    { const e = Math.hypot(px - sun[0], py - sun[1]); if (e < 46) return lerp([1.5, 1.2, 0.7], AMB, smooth(34, 46, e)); }
    for (let k = 0; k < 8; k++) {
      const [bx, by, r] = place[k]!, dx = (px - bx) / r, dy = (by - py) / r, e = dx * dx + dy * dy;
      if (k === 5) { const a = 0.24, u = dx * Math.cos(a) + dy * Math.sin(a), w = -dx * Math.sin(a) + dy * Math.cos(a), q2 = Math.hypot(u, w / 0.27), front = w < 0 || e > 1; if (front && q2 > 1.26 && q2 < 2.2 && Math.abs(q2 - 1.86) > 0.045) c = lerp(L('#ffe2a8'), L('#d99ad0'), smooth(1.3, 2.2, q2) * 0.8 + 0.2 * noise(q2 * 40, 1)); }
      if (e < 1 && !(k === 5 && (() => { const a = 0.24, u = dx * Math.cos(a) + dy * Math.sin(a), w = -dx * Math.sin(a) + dy * Math.cos(a), q2 = Math.hypot(u, w / 0.27); return w < 0 && q2 > 1.26 && q2 < 2.2 && Math.abs(q2 - 1.86) > 0.045; })())) {
        const z = Math.sqrt(1 - e), l = norm(v(sun[0] - bx, by - sun[1], r * 1.5)), t = 0.2, X = dx * Math.cos(t) - dy * Math.sin(t), Y = dx * Math.sin(t) + dy * Math.cos(t), nl = clamp(dx * l[0] + dy * l[1] + z * l[2]);
        c = mul(BODIES[k]!.f(X, Y, z), [0.2 + 1.15 * nl, 0.13 + 1.1 * nl, 0.3 + 0.95 * nl]);
      }
    }
    return c;
  }, 10, 4);
  // The audience: 212 people, every one of them holding a planet
  const r = rng(212), rows = [[21, 742, 0.52], [26, 772, 0.6], [30, 806, 0.7], [33, 846, 0.83], [34, 894, 1], [34, 952, 1.2], [34, 1020, 1.45]] as const; // 21+26+30+33+34+34+34 = 212
  let back = '', threads = ''; let n = 0; const cnt = Array(8).fill(0) as number[];
  rows.forEach(([m, y0, s], j) => {
    let row = '', lit = ''; const span = mix(980, 1740, j / 6), body = toHex([mix(74, 26, j / 6), mix(42, 18, j / 6), mix(138, 62, j / 6)]);
    for (let i = 0; i < m; i++) {
      const x = 800 + ((i - (m - 1) / 2) / m) * span + (r() - 0.5) * 12 * s, y = y0 + Math.pow((x - 800) / 800, 2) * -16 + (r() - 0.5) * 9 * s, up = (54 + 46 * r()) * s, side = r() < 0.5 ? -1 : 1, hx = x + side * (12 + 12 * r()) * s, hy = y - up;
      // Nearer bodies are easier to grab
      const w = place.map(([bx, , br]) => (0.3 + br / 60) * Math.exp(-Math.abs(bx - x) / 520)), tot = w.reduce((a, b) => a + b, 0); let q = r() * tot, k = 0; while (k < 7 && q > w[k]!) q -= w[k++]!; cnt[k]!++; n++;
      const [bx, by, br] = place[k]!, hue = BODIES[k]!.hue, a = Math.atan2(hy - by, hx - bx) + (r() - 0.5) * 0.5, ex = bx + Math.cos(a) * br * 0.96, ey = by + Math.sin(a) * br * 0.96, bow = (r() - 0.5) * 90;
      threads += `<path d="M${hx.toFixed(1)} ${(hy - 9 * s).toFixed(1)}Q${((hx + ex) / 2 + bow).toFixed(1)} ${((hy + ey) / 2 + 40).toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}" fill="none" stroke="${hue}" stroke-width="${(1 + s * 0.5).toFixed(2)}" opacity=".5"/>`;
      row += C(x, y - 15 * s, +(13 * s).toFixed(1), body) + D(`M${x - 24 * s} ${y + 30 * s}Q${x - 24 * s} ${y + 2 * s} ${x} ${y}Q${x + 24 * s} ${y + 2 * s} ${x + 24 * s} ${y + 30 * s}Z`, body) + S(`M${x + side * 17 * s} ${y + 14 * s}Q${x + side * 26 * s} ${y - 12 * s} ${hx} ${hy}`, body, +(7.5 * s).toFixed(1), 'stroke-linecap="round"');
      lit += `<g transform="translate(${hx.toFixed(1)} ${(hy - 6 * s).toFixed(1)}) rotate(${((r() - 0.5) * 30).toFixed(1)})">${R(-6.4 * s, -11 * s, 12.8 * s, 22 * s, body, 2)}${R(-5 * s, -9.6 * s, 10 * s, 19 * s, hue, 1.4)}${C(0, -1 * s, +(3 * s).toFixed(1), '#fff', 'opacity=".85"')}</g>`;
    }
    back += row + lit + (j < 6 ? '' : '');
  });
  if (n !== 212) throw new Error(String(n));
  const lab = place.map(([x, y, q], k) => { const t = `${cnt[k]}`; const yy = k === 0 ? y + 7 : y - q - (k === 5 ? 34 : 14), nw = tw(BODIES[k]!.name, 23, { w: 650 }), cx = k === 0 ? x - q - 14 - tw(t, 23, { w: 450 }) - 9 - nw / 2 : x; return T(cx, yy, BODIES[k]!.name, 23, { a: 'm', w: 650, f: '#fff' }) + T(cx + nw / 2 + 9, yy, t, 23, { w: 450, f: BODIES[k]!.hue }); }).join('');
  await save('g1', await over(im, svg(threads + back + lab)), 76);
};

// ─── The phone as a handle ──────────────────────────────────────────────────
export const g2 = async () => {
  // Screen first, 620 × 1320
  const sw = 620, sh = 1320;
  const pw = 470, planet = render(pw, pw, (px, py) => { const x = (px / pw) * 2 - 1, y = 1 - (py / pw) * 2, e = x * x + y * y; if (e > 1) return scale(NIGHT, 1.25); const z = Math.sqrt(1 - e), t = 0.24, nl = clamp(x * 0.62 + y * 0.42 + z * 0.66); return mul(jupiter(x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t), z), [0.24 + 1.05 * nl, 0.17 + 1.05 * nl, 0.3 + 0.95 * nl]); }, 10, 3);
  const { embed } = await import('./kit');
  let s = R(0, 0, sw, sh, toHex(NIGHT.map((c) => unlin(c * 1.25)) as RGB));
  s += T(sw / 2, 132, 'You have', 46, { a: 'm', f: '#cdb0ff' }) + T(sw / 2, 222, 'Jupiter', 92, { a: 'm', w: 760, f: '#fff' });
  s += await embed(planet, 75, 330, 470, 470); s += `<path d="M75 330H545V800H75Z M310 330A235 235 0 1 0 310 800A235 235 0 1 0 310 330Z" fill="${toHex(NIGHT.map((c) => unlin(c * 1.25)) as RGB)}" fill-rule="evenodd"/>`;
  s += S('M52 640A290 290 0 0 0 310 855', '#ffd15a', 12, 'stroke-linecap="round"') + D('M300 824L352 856L298 884Z', '#ffd15a') + C(310, 565, 285, 'none', 'stroke="#cdb0ff" stroke-width="3" opacity=".5"');
  s += T(sw / 2, 960, 'Pull', 54, { a: 'm', w: 720, f: '#ffd15a' }) + T(sw / 2, 1016, '45 others are holding it', 36, { a: 'm', f: '#fff' });
  s += R(60, 1082, 500, 18, '#5a3fc0', 9) + R(60, 1082, 318, 18, '#ffab5e', 9) + T(60, 1152, '13.1 km/s', 38, { w: 650, f: '#fff' }) + T(560, 1152, 'was 12.4', 38, { a: 'e', f: '#cdb0ff' });
  const { f, shade } = await handset(s, { at: v(-1.4, 0.03, 0), yaw: 0.42, tilt: -0.2, roll: 0.13, skin: '#b8714e', nail: '#e6a58f', sleeve: '#f0407e', body: '#4a3f78', amb: [0.36, 0.26, 0.52], sun: [1.7, 1.5, 1.35], rim: '#c98aff', glass: ['#8a5fd8', '#ffc0a0'] });
  const eye = v(0, 0.35, 7.7), cam = lens({ eye, at: v(0, -0.02, 0), fov: 27.5 }, W, H), key = norm(v(0.72, 0.5, 0.62)), from = starts(f, eye, cam.ray, W, H, 4, 13, 0.85), J = v(1.86, 0.42, -2.2), JR = 1.5;
  const sky = (px: number, py: number): RGB => {
    const u = px / W, w = py / H, n = fbm(u * 4 + 2, w * 3, 5, 5); let c = lerp(L('#4a2fa6'), L('#c0509f'), smooth(0.25, 1.15, w * 0.8 + u * 0.35)); c = scale(c, 0.82 + 0.36 * n);
    const st = hash(px / 6 | 0, py / 6 | 0, 3); if (st > 0.988) { const k = smooth(2.2, 0.4, Math.hypot(px % 6 - 3, py % 6 - 3) / (0.4 + (st - 0.988) * 80)); c = plus(c, [1, 0.95, 1], 0.8 * k); }
    return c;
  };
  const im = render(W, H, (px, py) => {
    const d = cam.ray(px, py), t = march(f, eye, d, from(px, py), 13, 130, 0.92);
    if (t >= 13) { // planet, then sky
      const oc = add(eye, J, -1), b = dot(oc, d), h = b * b - dot(oc, oc) + JR * JR;
      if (h > 0) { const p = add(eye, d, -b - Math.sqrt(h)), n = scale(add(p, J, -1) as RGB, 1 / JR) as V, a = 0.24, X = n[0] * Math.cos(a) - n[1] * Math.sin(a), Y = n[0] * Math.sin(a) + n[1] * Math.cos(a), nl = clamp(dot(n, norm(v(0.55, 0.42, 0.6)))), rim = Math.pow(1 - clamp(-dot(n, d)), 3); return plus(mul(jupiter(X, Y, n[2]), [0.12 + 1.3 * nl, 0.08 + 1.2 * nl, 0.2 + 1.05 * nl]), L('#ff9ad0'), rim * 0.35); }
      return sky(px, py);
    }
    return shade(add(eye, d, t), d, key);
  }, 11, 3);
  // The pull itself: forty-seven threads off the planet, ours in gold
  const j = cam.see(J), jr = Math.abs(cam.see(add(J, [0, JR, 0]))[1] - j[1]) * 0.985, r = rng(47); let arcs = '';
  for (let i = 0; i < 46; i++) { const a = 0.7 + r() * 1.5, x = j[0] + Math.cos(a) * jr, y = j[1] + Math.sin(a) * jr, ex = x + 140 + (r() - 0.5) * 900; arcs += `<path d="M${x.toFixed(0)} ${y.toFixed(0)}Q${(x + (r() - 0.5) * 60).toFixed(0)} ${(y + 160).toFixed(0)} ${ex.toFixed(0)} 1010" fill="none" stroke="${['#ffa3c4', '#cdb0ff', '#ffd15a', '#ff9d6b'][i % 4]}" stroke-width="2.4" opacity=".75"/>`; }
  await save('g2', await over(im, svg(`${arcs}${S(`M700 470C770 560 830 560 ${(j[0] - jr * 0.97).toFixed(0)} ${(j[1] + jr * 0.22).toFixed(0)}`, '#ffd15a', 7, 'stroke-linecap="round"')}${C(j[0] - jr * 0.97, j[1] + jr * 0.22, 13, '#ffd15a')}`)), 54);
};
// ─── Saturn, moments after ──────────────────────────────────────────────────
export const g3 = async () => {
  const buf = new Float32Array(W * H * 3), out: Pic = { d: new Uint8Array(W * H * 3), w: W, h: H }, eye = v(0.5, 2.3, 8.6), cam = lens({ eye, at: v(0.12, 0.02, 0), fov: 27.5 }, W, H), sun = norm(v(-0.75, 0.36, 0.5)), r = rng(5);
  const ax = 0.2, ca = Math.cos(ax), sa = Math.sin(ax), tip = (x: number, y: number, z: number): V => [x * ca - y * sa, x * sa + y * ca, z]; // the planet's own tilt
  // Seven places where children had hold of the ring: radius, angle, reach, pull (x, y, z)
  const hands = [[1.75, 0.5, 0.36, 0.34, 0.2, 0.1], [2.15, 1.5, 0.42, -0.1, 0.3, 0.32], [2.05, 2.6, 0.34, -0.36, -0.16, 0.1], [1.55, 3.6, 0.3, -0.24, 0.24, -0.1], [2.2, 4.4, 0.46, 0.12, -0.26, -0.36], [1.85, 5.3, 0.32, 0.3, 0.12, -0.22], [2.25, 0.0, 0.3, 0.42, -0.1, 0.18]] as const;
  const N = 1500000, cols: [number, RGB][] = [[1.25, L('#8a5fb0')], [1.42, L('#e59ac0')], [1.6, L('#ffcf8a')], [1.9, L('#ffe9b8')], [2.02, L('#ffc27a')], [2.2, L('#f58fb0')], [2.42, L('#b48af0')]];
  const hue = (q: number): RGB => { let i = 0; while (i < cols.length - 2 && q > cols[i + 1]![0]) i++; const [a, c0] = cols[i]!, [b, c1] = cols[i + 1]!; return lerp(c0, c1, clamp((q - a) / (b - a))); };
  const nrm = tip(0, 1, 0);
  for (let i = 0; i < N; i++) {
    const q = Math.sqrt(mix(1.27 * 1.27, 2.4 * 2.4, r())), dens = (q > 1.97 && q < 2.06 ? 0.05 : q < 1.45 ? 0.35 : 1) * (0.45 + 0.55 * noise(q * 60, 1, 3)) * (q > 2.31 && q < 2.33 ? 0.1 : 1); if (r() > dens) continue;
    const a = r() * Math.PI * 2, x0 = q * Math.cos(a), z0 = q * Math.sin(a), vk = Math.sqrt(1 / q); let vx = -vk * Math.sin(a), vz = vk * Math.cos(a), vy = 0, k = 0;
    for (const [hr, ha, reach, kx, ky, kz] of hands) { const g = 0.78 * Math.exp(-(Math.pow(x0 - hr * Math.cos(ha), 2) + Math.pow(z0 - hr * Math.sin(ha), 2)) / (reach * reach)) * (0.86 + 0.28 * r()); vx += kx * g; vy += ky * g; vz += kz * g; k += g; }
    // Leapfrog under the planet's gravity: cheap, and it keeps energy
    let x = x0, y = (r() - 0.5) * 0.006, z = z0; const dt = 0.1; let dead = false;
    for (let s = 0; s < 31; s++) { const d2 = x * x + y * y + z * z, g = -dt / (d2 * Math.sqrt(d2)); vx += x * g; vy += y * g; vz += z * g; x += vx * dt; y += vy * dt; z += vz * dt; if (d2 < 1.02) { dead = true; break; } }
    if (dead) continue;
    const p = tip(x, y, z), [px, py] = cam.see(p); if (px < 1 || py < 1 || px > W - 2 || py > H - 2) continue;
    // Hidden behind the planet?
    const d = norm(add(p, eye, -1)), b = dot(eye, d), h = b * b - dot(eye, eye) + 1; if (h > 0 && -b - Math.sqrt(h) < Math.hypot(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2])) continue;
    const sb = dot(p, sun), dark = sb < 0 && dot(p, p) - sb * sb < 1 ? 0.07 : 1, c = hue(q), w = 0.105 * dark * (1 + 0.9 * clamp(k)) * (0.6 + 0.8 * r());
    const i0 = px | 0, j0 = py | 0, fx = px - i0, fy = py - j0;
    for (const [ox, oy, ww] of [[0, 0, (1 - fx) * (1 - fy)], [1, 0, fx * (1 - fy)], [0, 1, (1 - fx) * fy], [1, 1, fx * fy]] as const) { const o = ((j0 + oy) * W + i0 + ox) * 3; buf[o]! += c[0] * w * ww; buf[o + 1]! += c[1] * w * ww; buf[o + 2]! += c[2] * w * ww; }
  }
  const sat = (px: number, py: number): RGB => {
    const d = cam.ray(px, py), b = dot(eye, d), h = b * b - dot(eye, eye) + 1; const n0 = fbm(px / 420 + 3, py / 330, 6, 5), w = clamp(px / W * 0.75 + (1 - py / H) * 0.25);
    if (h <= 0) { let c = lerp(L('#7a3fae'), L('#2d2180'), smooth(0.0, 0.9, w)); c = scale(c, 0.74 + 0.52 * n0); const st = hash(px / 6 | 0, py / 6 | 0, 5); if (st > 0.989) c = plus(c, [1, 0.94, 1], 0.8 * smooth(2.2, 0.4, Math.hypot(px % 6 - 3, py % 6 - 3) / (0.4 + (st - 0.989) * 80))); return c; }
    const n = add(eye, d, -b - Math.sqrt(h)), y = dot(n, nrm), a = Math.atan2(n[2], n[0] * ca + n[1] * sa), nl = clamp(dot(n, sun)), q = y * 9 + 0.35 * (fbm(a * 3, y * 7, 4, 4) - 0.5);
    let c = lerp(L('#ffdf9a'), L('#e39443'), smooth(0.3, 0.72, noise(q, 3, 2))); c = lerp(c, L('#c9627a'), 0.55 * smooth(0.5, 1, Math.abs(y))); c = scale(c, 0.93 + 0.14 * noise(q * 5, a, 9));
    // The ring's own shadow, ragged now
    const t = -y / dot(sun, nrm); let s = 1; if (t > 0) { const e = add(n, sun, t), rr = Math.hypot(e[0], e[1], e[2]) + 0.12 * (fbm(a * 4, 2, 8, 3) - 0.5); if (rr > 1.42 && rr < 2.4 && !(rr > 1.97 && rr < 2.06)) s = 0.42; }
    const rim = Math.pow(1 - clamp(-dot(n, d)), 3); return plus(mul(c, [0.1 + 1.28 * nl * s, 0.06 + 1.18 * nl * s, 0.17 + 1.02 * nl * s]), L('#b07aff'), rim * 0.3);
  };
  const im = render(W, H, sat, 12, 3), ln = (i: number) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  for (let i = 0; i < W * H * 3; i += 3) { const m = 1 - Math.exp(-(buf[i]! + buf[i + 1]! + buf[i + 2]!) * 0.62); for (let z = 0; z < 3; z++) out.d[i + z] = clamp(unlin(film(ln(im.d[i + z]!) * (1 - m * 0.72) + buf[i + z]! * 1.25)), 0, 255); }
  const a = 'Saturn', b = '31 phones let go 40 seconds ago', w = tw(b, 25) + 60;
  await save('g3', await over(out, svg(R(48, H - 162, w, 114, STONE, 6) + T(78, H - 108, a, 40, { w: 720 }) + T(78, H - 72, b, 25, { f: '#565c6b' }))), 74);
};
