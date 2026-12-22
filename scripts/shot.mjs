// node scripts/shot.mjs <url> <out> [w h] [js to run before each shot…]   (start scripts/browser.mjs first)
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
const [url, out, w = 1440, h = 900, ...js] = process.argv.slice(2);
const b = await chromium.connect(readFileSync('.shots/ws', 'utf8')).catch(() => chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] }));
const p = await b.newPage({ viewport: { width: +w, height: +h }, hasTouch: +w < 800, isMobile: +w < 800 });
const said = new Set(), say = (s) => { const k = s.slice(0, 1400); if (!said.has(k) && said.size < 4) { said.add(k); console.log(k); } };
p.on('console', (m) => ['error', 'warning'].includes(m.type()) && say(`${m.type()} ${m.text().replace(/\s*\n\s*/g, '\n')}`));
p.on('pageerror', (e) => say('pageerror ' + e.message));
await p.goto(url); await p.waitForSelector('html[data-ready]', { state: 'attached', timeout: 30000 });
for (let i = 0; i < Math.max(1, js.length); i++) { if (js[i]) { const r = await p.evaluate(js[i]); if (r !== undefined && r !== null) console.log(JSON.stringify(r)); } await p.waitForTimeout(120); await p.screenshot({ path: js.length > 1 ? out.replace('.png', `-${i}.png`) : out }); }
await p.close(); await b.close();
