// node scripts/shots.mjs [WxH] [moments|all] [out.png] [cols] [cell] [base]
// Moments are indices into World.stops(), scroll positions like "about+1.2" (section top plus viewport heights), or "top-0.5" for the opening move.
import { chromium } from '@playwright/test';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import sharp from 'sharp';
const [size = '1440x900', what = 'all', out = '.shots/tour.png', cols = '2', cell = '900', base = process.env.BASE ?? 'http://localhost:5173'] = process.argv.slice(2);
const [w, h] = size.split('x').map(Number); mkdirSync('.shots', { recursive: true });
for (let i = 0; i < 40; i++) { try { if ((await fetch(base)).ok) break; } catch { await new Promise((r) => setTimeout(r, 500)); } }
const opts = { channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] };
const b = existsSync('.shots/ws') ? await chromium.connect(readFileSync('.shots/ws', 'utf8')).catch(() => chromium.launch(opts)) : await chromium.launch(opts);
const cx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 800, hasTouch: w < 1000, deviceScaleFactor: w < 800 ? 2 : 1 }), p = await cx.newPage(), said = new Set();
const say = (s) => { if (!said.has(s) && said.size < 5) { said.add(s); console.log(s.slice(0, 900)); } };
p.on('console', (m) => ['error', 'warning'].includes(m.type()) && say(m.text())); p.on('pageerror', (e) => say(`pageerror ${e.message}`));
const t0 = Date.now(), lap = (s) => process.env.LAP && console.log(s, Date.now() - t0);
await p.goto(`${base}/?tier=1`); await p.waitForSelector('html[data-full]', { state: 'attached', timeout: 40000 });
await p.waitForFunction(() => document.documentElement.dataset.open, undefined, { timeout: 15000 });
lap('ready'); const stops = await p.evaluate(() => window.gnomon.plaza.world.stops().map((s) => [s.y, `${s.name}${s.i}`]));
const list = what === 'all' ? stops.map((_, i) => String(i)) : what.split(','); const shots = [];
for (const m of list) {
  await p.evaluate(({ m, stops }) => {
    const w = window.gnomon.plaza, top = /^top([-+][\d.]+)$/.exec(m), q = /^([a-z]+)\+?(-?[\d.]+)?$/.exec(m);
    if (top && +top[1] < 0) { w.jump(0); return new Promise((r) => setTimeout(() => { w.world.render(+top[1] * innerHeight); r(); }, 300)); }
    w.jump(top ? +top[1] * innerHeight : /^\d+$/.test(m) ? stops[+m][0] : document.getElementById(q[1]).getBoundingClientRect().top + scrollY + +(q[2] ?? 0) * innerHeight);
  }, { m, stops });
  await p.waitForTimeout(500); shots.push(await p.screenshot()); lap(m);
}
await cx.close(); await b.close();
const im = await Promise.all(shots.map((s) => sharp(s).resize({ width: +cell }).toBuffer({ resolveWithObject: true }))), C = +cols, H = im[0].info.height + 8;
await sharp({ create: { width: C * (+cell + 8), height: Math.ceil(im.length / C) * H, channels: 3, background: '#f0f' } }).composite(im.map((m, i) => ({ input: m.data, left: (i % C) * (+cell + 8), top: Math.floor(i / C) * H }))).png().toFile(out);
console.log(out, list.map((m) => (/^\d+$/.test(m) ? stops[+m][1] : m)).join(' '));
