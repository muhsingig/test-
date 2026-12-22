/** Solves the fixed sculptures from site.ts and writes compact data to public/data. Fails the build if a shadow would be wrong. */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import sharp from 'sharp';
import { me, projects } from '../src/content/site';
import { fixed } from '../src/scene/spec';
import { encode } from '../src/solver/codec';
import type { Solved } from '../src/solver/recipes';
import type { GlyphSet } from '../src/solver/shapes';
import { bitmap, fillRegions, fillShadow, iou } from '../src/solver/score';
import { bounds } from '../src/solver/shapes';
import { buildMesh, PAINTED } from '../src/solver/solve';
import { portraitGrid } from './portrait';
import { heroStill, portraitStill, save } from './still';

const files = ['src/content/site.ts', 'src/scene/spec.ts', 'src/scene/hero.ts', 'src/generated/glyphs-build.json', 'scripts/gen.ts', 'scripts/portrait.ts', 'scripts/still.ts', ...readdirSync('src/solver').map((f) => `src/solver/${f}`)];
const h = createHash('sha1'); for (const f of files) h.update(readFileSync(f)); if (existsSync('public/portrait.jpg')) h.update(readFileSync('public/portrait.jpg'));
const pictures = projects.filter((p) => p.study).map((p) => [p.slug, [`public/work/${p.slug}/cover.jpg`, `public/art/${p.slug}/cover.webp`].find(existsSync)] as const);
for (const [, f] of pictures) if (f) h.update(readFileSync(f));
const stamp = h.digest('hex'), out = 'public/data';
if (!process.argv.includes('--force') && existsSync(resolve(out, 'stamp.txt')) && readFileSync(resolve(out, 'stamp.txt'), 'utf8') === stamp) { console.log('sculptures are up to date'); process.exit(0); }

const set = JSON.parse(readFileSync('src/generated/glyphs-build.json', 'utf8')) as GlyphSet;
for (const [what, s] of [['NAME', me.name], ...projects.filter((p) => p.study).map((p) => [`Title of ${p.slug}`, p.title])] as [string, string][]) {
  const bad = [...s.toUpperCase()].filter((c) => !set.glyphs[c]);
  if (bad.length) throw new Error(`${what} "${s}" uses ${bad.map((c) => `"${c}"`).join(', ')}, which Archivo cannot cast. Use Latin letters, digits or . ! ? & ' -`);
}
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
const t0 = performance.now(); let name: Solved | null = null; let bytes = 0, gz = 0, shards = 0, worst = 1;
for (const [id, make] of Object.entries(fixed(set))) {
  const s = make(); if (id === 'name-wide') name = s;
  const d = encode(s.sets), solid = buildMesh(s.sets, (m) => m < PAINTED);
  s.solutions.forEach((q) => { const b = bounds(q.target), B = { x0: b.x0 - 0.3, x1: b.x1 + 0.3, y0: b.y0 - 0.3, y1: b.y1 + 0.3 }, res = 120 / (b.y1 - b.y0); const v = iou(fillRegions(bitmap(B, res), q.target), fillShadow(bitmap(B, res), solid, q.light, q.rec)); worst = Math.min(worst, v); if (v < 0.95) throw new Error(`${id} (${q.label}) only scores ${v.toFixed(3)}`); });
  writeFileSync(resolve(out, `${id}.bin`), d); bytes += d.length; gz += gzipSync(d).length; shards += s.sets.reduce((n, q) => n + q.plates.length, 0);
}
const grid = await portraitGrid(me.name, set); writeFileSync(resolve(out, 'portrait.bin'), grid);
await save(await heroStill(name!, 1600, 900), resolve(out, 'hero.webp')); await save(await heroStill(name!, 1200, 630), resolve(out, 'og.jpg'), 84); await save(portraitStill(grid), resolve(out, 'portrait.webp'), 40);
for (const [slug, f] of pictures) if (f) await sharp(f).resize(152, 96, { fit: 'cover' }).webp({ quality: 74 }).toFile(resolve(out, `thumb-${slug}.webp`));
writeFileSync(resolve(out, 'stamp.txt'), stamp);
console.log(`${shards} shards, ${(bytes / 1024) | 0} KB (${(gz / 1024) | 0} KB gzipped), worst IoU ${worst.toFixed(3)}, ${((performance.now() - t0) / 1000).toFixed(1)}s`);
