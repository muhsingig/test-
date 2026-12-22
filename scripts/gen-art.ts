/** Draws every project picture. `npx tsx scripts/gen-art.ts [slug] [glass|g1|g2|g3]` */
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';
import { setDir, windowPair, type Painter } from './art/kit';

type Piece = 'glass' | 'g1' | 'g2' | 'g3';
interface Art { symbol: string; glass: Painter; g1: () => Promise<void>; g2: () => Promise<void>; g3: () => Promise<void> }
const load: Record<string, () => Promise<Art>> = {
  tidemark: () => import('./art/tidemark'), orrery: () => import('./art/orrery'), canopy: () => import('./art/canopy'),
  plumb: () => import('./art/plumb'), overture: () => import('./art/overture'), kiln: () => import('./art/kiln'),
};
const [slug = 'all', only] = process.argv.slice(2), self = fileURLToPath(import.meta.url);

if (self.endsWith('.ts')) {
  // Bundle first: the ray marchers run three times faster without tsx's function-name wrappers. Then one process per picture.
  const slugs = slug === 'all' ? Object.keys(load) : [slug], out = `node_modules/.cache/gnomon-art/${slug}-${only ?? 'all'}.mjs`;
  if (!load[slugs[0]!]) throw new Error(`Unknown project ${slug}. Try ${Object.keys(load).join(', ')}`);
  buildSync({ entryPoints: [self], bundle: true, platform: 'node', format: 'esm', packages: 'external', outfile: out });
  const jobs = slugs.flatMap((s) => (only ? [only] : ['g1', 'g2', 'g3', 'glass']).map((p) => [s, p])), t = Date.now();
  let failed = 0;
  await Promise.all(Array.from({ length: Math.max(2, availableParallelism() - 1) }, async () => {
    for (let j = jobs.shift(); j; j = jobs.shift()) failed += await new Promise<number>((ok) => spawn(process.execPath, [out, ...j!], { stdio: 'inherit' }).on('exit', (c) => ok(c ?? 1)));
  }));
  console.log(`Done in ${((Date.now() - t) / 1000).toFixed(0)} s`);
  if (failed) process.exit(1);
} else {
  setDir(slug);
  const a = await load[slug]!(), p = only as Piece;
  if (p === 'glass') await windowPair(a.symbol, a.glass); else await a[p]();
  console.log(`  ${slug} ${p}: ${(process.cpuUsage().user / 1e6).toFixed(1)} s of CPU`);
}
