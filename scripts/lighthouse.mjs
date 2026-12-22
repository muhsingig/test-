// The long pauses matter: without them Lighthouse can stop before the plaza has started, and score the loading screen.
// node scripts/lighthouse.mjs [page, e.g. work/orrery] [desktop|mobile]   Needs `npm run preview`. Prints the scores and the vitals; the full report goes to .lighthouse/.
import { launch } from 'chrome-launcher';
import lighthouse, { desktopConfig } from 'lighthouse';
import { mkdirSync, writeFileSync } from 'node:fs';
const [page = '', form = 'desktop'] = process.argv.slice(2), path = `/${page.replace(/^\/+/, '')}`, base = process.env.BASE ?? 'http://localhost:4173';
const chrome = await launch({ chromeFlags: ['--headless=new', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  const r = await lighthouse(base + path, { port: chrome.port, output: 'html', logLevel: 'error', pauseAfterFcpMs: 6000, pauseAfterLoadMs: 6000, networkQuietThresholdMs: 3000, cpuQuietThresholdMs: 3000 }, form === 'desktop' ? desktopConfig : undefined), { categories: c, audits: a } = r.lhr;
  mkdirSync('.lighthouse', { recursive: true }); writeFileSync(`.lighthouse/${form}${path.replace(/\W+/g, '-')}.html`, r.report);
  console.log(form, path, Object.values(c).map((k) => `${k.title} ${Math.round(k.score * 100)}`).join(', '));
  console.log(['first-contentful-paint', 'largest-contentful-paint', 'total-blocking-time', 'cumulative-layout-shift', 'speed-index'].map((k) => `${k} ${a[k].displayValue}`).join(', '));
  { const s = a['final-screenshot']?.details?.data; if (s) writeFileSync(`.lighthouse/last-${form}.jpg`, Buffer.from(s.split(',')[1], 'base64')); const sum = a['bootup-time'].details?.items?.map((i) => i.url.split('/').pop()) ?? []; if (path === '/' && !sum.some((u) => u.startsWith('plaza'))) console.log('  note: the plaza code did not run in this pass'); }
  if (process.env.TASKS) for (const t of a['long-tasks'].details?.items ?? []) console.log('  task', Math.round(t.startTime), Math.round(t.duration), t.url.split('/').pop());
  for (const k of Object.values(c)) for (const q of k.auditRefs) { const v = a[q.id]; if (q.weight && v.score !== null && v.score < 0.9) console.log(`  ${k.id}: ${v.title} ${v.displayValue ?? ''}`); }
} finally { try { await chrome.kill(); } catch { /* Windows can hold the temporary profile open a moment longer */ } }
