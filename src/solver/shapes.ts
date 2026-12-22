/** 2D target shapes: flat [x,y,…] rings. A region is one outer ring and its holes. */
export interface Region { o: number[]; h: number[][] }
export interface GlyphSet { glyphs: Record<string, { w: number; c: number[][] }>; kern: Record<string, number> }
export interface Bounds { x0: number; y0: number; x1: number; y1: number }

export const area = (r: readonly number[]): number => {
  let s = 0;
  for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) s += r[j]! * r[i + 1]! - r[i]! * r[j + 1]!;
  return s / 2;
};
export const inside = (r: readonly number[], x: number, y: number): boolean => {
  let c = false;
  for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) {
    const yi = r[i + 1]!, yj = r[j + 1]!;
    if (yi > y !== yj > y && x < ((r[j]! - r[i]!) * (y - yi)) / (yj - yi) + r[i]!) c = !c;
  }
  return c;
};
export const bounds = (rs: readonly Region[]): Bounds => {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const { o } of rs) for (let i = 0; i < o.length; i += 2) {
    b.x0 = Math.min(b.x0, o[i]!); b.x1 = Math.max(b.x1, o[i]!);
    b.y0 = Math.min(b.y0, o[i + 1]!); b.y1 = Math.max(b.y1, o[i + 1]!);
  }
  return b;
};

/** Group rings into regions. Rings wound against the largest ring are holes. */
export const toRegions = (rings: readonly number[][]): Region[] => {
  if (!rings.length) return [];
  const a = rings.map(area);
  const big = a.reduce((m, v) => (Math.abs(v) > Math.abs(m) ? v : m), 0), sg = Math.sign(big);
  const outs = rings.flatMap((r, i) => (Math.sign(a[i]!) === sg ? [{ r: { o: r, h: [] } as Region, a: Math.abs(a[i]!) }] : []));
  rings.forEach((r, i) => {
    if (Math.sign(a[i]!) === sg) return;
    const host = outs.filter((q) => inside(q.r.o, r[0]!, r[1]!)).sort((p, q) => p.a - q.a)[0];
    host?.r.h.push(r);
  });
  return outs.map((q) => q.r);
};

export const map = (rs: readonly Region[], f: (x: number, y: number) => readonly [number, number]): Region[] => {
  const g = (r: number[]) => { const o: number[] = []; for (let i = 0; i < r.length; i += 2) o.push(...f(r[i]!, r[i + 1]!)); return o; };
  return rs.map((r) => ({ o: g(r.o), h: r.h.map(g) }));
};

/** Lay text out with cap height 1, baseline y=0, first glyph at x=0. Unknown characters are skipped. */
export const text = (s: string, set: GlyphSet, track = 0): { regions: Region[]; width: number } => {
  let x = 0, prev = '';
  const regions: Region[] = [];
  for (const ch of s.toUpperCase()) {
    const g = set.glyphs[ch];
    if (!g) continue;
    x += (set.kern[prev + ch] ?? 0) / 1000;
    regions.push(...map(toRegions(g.c), (a, b) => [a / 1000 + x, b / 1000]));
    x += g.w / 1000 + track;
    prev = ch;
  }
  return { regions, width: Math.max(0, x - track) };
};

/** Fit regions into a box, centred, keeping their proportions unless `stretch`. */
export const fit = (rs: readonly Region[], b: Bounds, stretch = false): Region[] => {
  const s = bounds(rs), w = s.x1 - s.x0 || 1, h = s.y1 - s.y0 || 1;
  let kx = (b.x1 - b.x0) / w, ky = (b.y1 - b.y0) / h;
  if (!stretch) kx = ky = Math.min(kx, ky);
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, sx = (s.x0 + s.x1) / 2, sy = (s.y0 + s.y1) / 2;
  return map(rs, (x, y) => [cx + (x - sx) * kx, cy + (y - sy) * ky]);
};
export const rect = (x0: number, y0: number, x1: number, y1: number): Region => ({ o: [x0, y0, x1, y0, x1, y1, x0, y1], h: [] });
