/** Shared tools for the drawn pictures: type as outlines, noise, painting, budgeted WebP. Everything is deterministic. */
import * as fk from 'fontkit';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
import { EMBLEM, SYMBOLS } from '../../src/solver/symbols';
import { fit } from '../../src/solver/shapes';

export const W = 1600, H = 1000;
export const INK = '#1d2436', STONE = '#f1ece2', STONE2 = '#e4ddcf', STONE3 = '#cfc6b5';
export type RGB = [number, number, number];

// ─── Numbers ────────────────────────────────────────────────────────────────
export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const rng = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const hash = (x: number, y: number, s = 0) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Value noise, 0..1. */
export const noise = (x: number, y: number, s = 0) => {
  const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * a * (a * (a * 6 - 15) + 10), v = b * b * b * (b * (b * 6 - 15) + 10);
  return mix(mix(hash(i, j, s), hash(i + 1, j, s), u), mix(hash(i, j + 1, s), hash(i + 1, j + 1, s), u), v);
};
export const fbm = (x: number, y: number, s = 0, oct = 5) => { let v = 0, a = 0.5, n = 0; for (let o = 0; o < oct; o++) { v += a * noise(x, y, s + o); n += a; a *= 0.5; const t = x * 1.6 - y * 1.2; y = x * 1.2 + y * 1.6; x = t; } return v / n; };

// ─── Colour ─────────────────────────────────────────────────────────────────
export const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const toHex = (c: RGB) => '#' + c.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
export const lin = (v: number) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
export const unlin = (v: number) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
export const L = (h: string): RGB => hex(h).map(lin) as RGB;
export const lum = (r: number, g: number, b: number) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
export const blend = (a: RGB, b: RGB, t: number): RGB => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const tint = (a: string, b: string, t: number) => toHex(blend(hex(a), hex(b), t));

// ─── Type ───────────────────────────────────────────────────────────────────
const font = (fk as any).openSync('node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2') as any;
const cuts = new Map<string, any>();
export interface TO { w?: number; wd?: number; f?: string; a?: 's' | 'm' | 'e'; o?: number; tn?: boolean }
const lay = (s: string, o: TO) => {
  const k = `${o.w ?? 450}/${o.wd ?? 100}`;
  if (!cuts.has(k)) cuts.set(k, font.getVariation({ wght: o.w ?? 450, wdth: o.wd ?? 100 }));
  const f = cuts.get(k);
  for (const c of s) if (!f.hasGlyphForCodePoint(c.codePointAt(0)!)) throw new Error(`No glyph for "${c}" in "${s}"`);
  return { f, r: f.layout(s, o.tn === false ? [] : ['tnum']) };
};
export const tw = (s: string, size: number, o: TO = {}) => { const { f, r } = lay(s, o); return (r.positions.reduce((a: number, p: any) => a + p.xAdvance, 0) * size) / f.unitsPerEm; };
/** One line of Archivo as a path. (x, y) is the baseline start, middle or end. */
export const T = (x: number, y: number, s: string, size: number, o: TO = {}) => {
  const { f, r } = lay(s, o), k = size / f.unitsPerEm; let d = '';
  let X = o.a ? x - tw(s, size, o) * (o.a === 'm' ? 0.5 : o.a === 'e' ? 1 : 0) : x;
  const n = (v: number) => v.toFixed(2);
  r.glyphs.forEach((g: any, i: number) => {
    for (const { command: c, args: a } of g.path.commands) {
      const p = a.map((v: number, j: number) => n(j % 2 ? y - v * k : X + v * k)).join(' ');
      d += c === 'moveTo' ? `M${p}` : c === 'lineTo' ? `L${p}` : c === 'quadraticCurveTo' ? `Q${p}` : c === 'bezierCurveTo' ? `C${p}` : 'Z';
    }
    X += r.positions[i].xAdvance * k;
  });
  return `<path d="${d}" fill="${o.f ?? INK}"${o.o != null ? ` opacity="${o.o}"` : ''}/>`;
};
export const wrap = (s: string, size: number, max: number, o: TO = {}) => {
  const out: string[] = []; let l = '';
  for (const w of s.split(' ')) { const t = l ? l + ' ' + w : w; if (l && tw(t, size, o) > max) { out.push(l); l = w; } else l = t; }
  return [...out, l];
};
export const P = (x: number, y: number, s: string, size: number, max: number, lh = 1.4, o: TO = {}) => wrap(s, size, max, o).map((l, i) => T(x, y + i * size * lh, l, size, o)).join('');

// ─── SVG ────────────────────────────────────────────────────────────────────
export const R = (x: number, y: number, w: number, h: number, f: string, r = 0, more = '') => `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${Math.max(0, w).toFixed(2)}" height="${Math.max(0, h).toFixed(2)}" fill="${f}"${r ? ` rx="${r}"` : ''} ${more}/>`;
export const C = (x: number, y: number, r: number, f: string, more = '') => `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${r}" fill="${f}" ${more}/>`;
export const Ln = (x0: number, y0: number, x1: number, y1: number, s: string, w = 1, more = '') => `<line x1="${x0.toFixed(2)}" y1="${y0.toFixed(2)}" x2="${x1.toFixed(2)}" y2="${y1.toFixed(2)}" stroke="${s}" stroke-width="${w}" ${more}/>`;
export const pts = (p: readonly (readonly [number, number])[], close = false) => 'M' + p.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L') + (close ? 'Z' : '');
export const D = (d: string, f: string, more = '') => `<path d="${d}" fill="${f}" ${more}/>`;
export const S = (d: string, s: string, w: number, more = '') => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" ${more}/>`;
/** Catmull-Rom through points. */
export const curve = (p: readonly (readonly [number, number])[]) => {
  let d = `M${p[0]![0].toFixed(1)} ${p[0]![1].toFixed(1)}`;
  for (let i = 0; i < p.length - 1; i++) { const a = p[Math.max(0, i - 1)]!, b = p[i]!, c = p[i + 1]!, e = p[Math.min(p.length - 1, i + 2)]!; d += `C${[b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6, c[0], c[1]].map((v) => v.toFixed(1)).join(' ')}`; }
  return d;
};
export const svg = (body: string, w = W, h = H, bg = '') => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${bg ? R(0, 0, w, h, bg) : ''}${body}</svg>`;
export const png = (s: string) => Buffer.from(new Resvg(s, { font: { loadSystemFonts: false } }).render().asPng());
/** An SVG drawing as raw RGBA. */
export const raw = async (s: string) => { const { data, info } = await sharp(png(s)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { d: new Uint8Array(data), w: info.width, h: info.height }; };
export const embed = async (im: Pic, x: number, y: number, w: number, h: number, more = '') => `<image x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none" xlink:href="data:image/png;base64,${(await sharp(Buffer.from(im.d), { raw: { width: im.w, height: im.h, channels: 3 } }).png({ compressionLevel: 3 }).toBuffer()).toString('base64')}" ${more}/>`;

// ─── Pixels ─────────────────────────────────────────────────────────────────
export interface Pic { d: Uint8Array; w: number; h: number }
/**
 * Paint flat colour from a function of the 1280×800 plane, then let `tone` vary it as glass would.
 * `f` must return shared colour objects: a pixel is only supersampled when its corners disagree.
 */
export const paint = (w: number, h: number, f: (x: number, y: number) => RGB, tone?: (x: number, y: number) => number, ss = 4, vw = 1280, vh = 800): Pic => {
  const d = new Uint8Array(w * h * 3), kx = vw / w, ky = vh / h, n = ss * ss, Q = 3, tw = Math.ceil(w / Q) + 2, th = Math.ceil(h / Q) + 2, tm = new Float32Array(tw * th);
  if (tone) for (let j = 0, q = 0; j < th; j++) for (let i = 0; i < tw; i++) tm[q++] = tone(i * Q * kx, j * Q * ky);
  let up: RGB[] = Array.from({ length: w + 1 }, (_, i) => f(i * kx, 0));
  for (let j = 0, q = 0; j < h; j++) {
    const dn: RGB[] = Array.from({ length: w + 1 }, (_, i) => f(i * kx, (j + 1) * ky));
    for (let i = 0; i < w; i++, q += 3) {
      let c = up[i]!;
      if (c !== up[i + 1] || c !== dn[i] || c !== dn[i + 1]) {
        let r = 0, g = 0, b = 0;
        for (let v = 0; v < ss; v++) for (let u = 0; u < ss; u++) { const e = f((i + (u + 0.5) / ss) * kx, (j + (v + 0.5) / ss) * ky); r += e[0]; g += e[1]; b += e[2]; }
        c = [r / n, g / n, b / n];
      }
      let m = 0;
      if (tone) { const x = i / Q, y = j / Q, a = x | 0, b = y | 0, k = b * tw + a, u = x - a, v = y - b; m = mix(mix(tm[k]!, tm[k + 1]!, u), mix(tm[k + tw]!, tm[k + tw + 1]!, u), v); }
      // m < 0 deepens toward the colour itself (thicker glass), m > 0 lets more light in.
      for (let z = 0; z < 3; z++) d[q + z] = clamp(m < 0 ? 255 * Math.pow(c[z]! / 255, 1 - m * 2.2) : c[z]! + (255 - c[z]!) * m, 0, 255) + 0.5;
    }
    up = dn;
  }
  return { d, w, h };
};
export const symbolPath = (name: string, w: number, h: number) => {
  const s = EMBLEM * h, rs = fit(SYMBOLS[name]!(), { x0: -s, y0: -s, x1: s, y1: s });
  const ring = (o: number[]) => { let d = ''; for (let i = 0; i < o.length; i += 2) d += `${i ? 'L' : 'M'}${(w / 2 + o[i]!).toFixed(2)} ${(h / 2 - o[i + 1]!).toFixed(2)}`; return d + 'Z'; };
  return rs.map((r) => ring(r.o) + r.h.map(ring).join('')).join('');
};

let dir = 'public/art';
export const setDir = (s: string) => { dir = `public/art/${s}`; mkdirSync(dir, { recursive: true }); };
/** Save as WebP at the best quality that fits `kb`. */
export const save = async (name: string, im: Pic | Buffer, kb: number) => {
  const src = Buffer.isBuffer(im) ? await sharp(im).removeAlpha().raw().toBuffer({ resolveWithObject: true }) : { data: Buffer.from(im.d), info: { width: im.w, height: im.h } };
  const enc = (q: number) => sharp(src.data, { raw: { width: src.info.width, height: src.info.height, channels: 3 } }).webp({ quality: q, effort: process.env.ART_FAST ? 0 : 4, smartSubsample: true }).toBuffer();
  if (process.env.ART_FAST) { writeFileSync(`${dir}/${name}.webp`, await enc(80)); return; }
  let lo = 22, hi = 92, best = await enc(lo), bq = lo;
  while (lo <= hi) { const q = (lo + hi) >> 1, b = await enc(q); if (b.length <= kb * 1000) { best = b; bq = q; lo = q + 1; } else hi = q - 1; }
  writeFileSync(`${dir}/${name}.webp`, best);
  console.log(`${dir}/${name}.webp ${(best.length / 1000).toFixed(0)} KB q${bq}`);
};
/** For drawings in flat colour: exact, and smaller than a lossy file. */
export const saveFlat = async (name: string, im: Buffer) => {
  const p = await sharp(im).removeAlpha().png({ palette: true, dither: 0 }).toBuffer(), b = await sharp(p).webp({ lossless: true, effort: process.env.ART_FAST ? 0 : 6 }).toBuffer();
  writeFileSync(`${dir}/${name}.webp`, b); console.log(`${dir}/${name}.webp ${(b.length / 1000).toFixed(0)} KB lossless`);
};
/** Take the bite off per-pixel detail that a small file cannot hold anyway. */
export const soften = async (im: Pic, s: number): Promise<Pic> => ({ ...im, d: new Uint8Array(await sharp(Buffer.from(im.d), { raw: { width: im.w, height: im.h, channels: 3 } }).blur(s).raw().toBuffer()) });
export const over = async (im: Pic, s: string) => sharp(Buffer.from(im.d), { raw: { width: im.w, height: im.h, channels: 3 } }).composite([{ input: png(s) }]).png({ compressionLevel: 2 }).toBuffer();

export type Painter = { f: (x: number, y: number) => RGB; tone: (x: number, y: number) => number };
export const windowPair = async (symbol: string, { f, tone }: Painter) => {
  const g = paint(1280, 800, f, tone); await save('glass', g, 46);
  // The symbol must stay readable: report the darkest light behind it.
  const mask = await raw(svg(D(symbolPath(symbol, 1280, 800), '#fff', `stroke="#fff" stroke-width="40"`), 1280, 800, '#000'));
  const ls: number[] = []; let lowAll = 1;
  for (let i = 0; i < 1280 * 800; i++) { const v = lum(g.d[i * 3]!, g.d[i * 3 + 1]!, g.d[i * 3 + 2]!); if (v < lowAll) lowAll = v; if (mask.d[i * 4]! > 128) ls.push(v); }
  ls.sort((a, b) => a - b);
  console.log(`  behind symbol: p2 ${ls[(ls.length * 0.02) | 0]!.toFixed(2)} p10 ${ls[(ls.length * 0.1) | 0]!.toFixed(2)} median ${ls[ls.length >> 1]!.toFixed(2)}; darkest anywhere ${lowAll.toFixed(3)}`);
  const big = paint(W, H, f, tone);
  await save('cover', await over(big, svg(`<defs><filter id="b" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="1.6"/></filter></defs><g filter="url(#b)">${D(symbolPath(symbol, W, H), INK, 'opacity=".94"')}</g>`)), 58);
};
