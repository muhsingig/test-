// node scripts/fps.mjs [WxH] [tier] : scrolls the whole day once and reports frame times on the real GPU
import { chromium } from '@playwright/test';
const [size = '1440x900', tier = '', secs = '24'] = process.argv.slice(2), [w, h] = size.split('x').map(Number), base = process.env.BASE ?? 'http://localhost:4173';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 800 ? 2 : 1, isMobile: w < 800, hasTouch: w < 800 })).newPage();
await p.goto(`${base}/${tier ? `?tier=${tier}` : ''}`); await p.waitForSelector('html[data-full]', { state: 'attached', timeout: 40000 });
const r = await p.evaluate(async (secs) => {
  const z = window.gnomon.plaza, end = document.documentElement.scrollHeight - innerHeight, by = {}; let last = performance.now(), t0 = last;
  await new Promise((done) => { const f = (t) => { const d = t - last; last = t; if (d > 0) (by[z.world.active] ??= []).push(d); const k = (t - t0) / 1000 / secs; if (k > 1) return done(); z.lenis ? z.lenis.scrollTo(end * k, { immediate: true }) : scrollTo(0, end * k); requestAnimationFrame(f); }; requestAnimationFrame(f); });
  const q = (a, x) => [...a].sort((m, n) => m - n)[Math.floor((a.length - 1) * x)]; const all = Object.values(by).flat();
  const line = (a) => `${(1000 / (a.reduce((m, n) => m + n, 0) / a.length)).toFixed(0)} fps mean, median ${q(a, .5).toFixed(1)} ms, p95 ${q(a, .95).toFixed(1)} ms`;
  return [`all: ${line(all)}`, ...Object.entries(by).map(([k, a]) => `${k}: ${line(a)}`), `tier now ${z.tier}`];
}, +secs);
console.log(r.join('\n')); await b.close();
