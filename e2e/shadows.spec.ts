/** What the GPU really draws, through the site's own shadow lookup, against the brief's thresholds. */
import { expect, test, type Page } from '@playwright/test';
const SOLVED = 0.95, BROKEN = 0.5;
interface Lab { names: string[]; show(k: string, i: number): void; score(i: number, az: number, el: number): number; solutions(): number; picture(k: string, az?: number): Promise<number | null> }
declare global { interface Window { lab: Lab } }

test.describe.configure({ mode: 'serial' });
let page: Page;
test.beforeAll(async ({ browser }) => { page = await browser.newPage({ viewport: { width: 640, height: 400 } }); await page.goto('/lab/'); await page.waitForSelector('html[data-ready]', { state: 'attached' }); });
test.afterAll(async () => { await page.close(); });

const GROUPS: [string, string[]][] = [
  ['the name', ['name-wide', 'name-tall']], ['the six projects', ['work-']], ['the archive', ['object-']],
  ['the torch', ['phrase-', '=word:HELLO WORLD!', '=word:I', '=word:ÅNGSTRÖM', '=word:WWWWWWWWWWWW', '=tall:&&&&&&&&&&&&', '=tall:WWWWWWWWWWWW', '=tall:-']],
];
for (const [what, keys] of GROUPS) test(`${what}: resolves from its angle, unreadable 12 degrees off`, async () => {
  const names = await page.evaluate((ks) => ks.flatMap((k) => (k.startsWith('=') ? [k.slice(1)] : window.lab.names.filter((n) => n.startsWith(k)))), keys);
  expect(names.length).toBeGreaterThanOrEqual(2);
  for (const k of names) {
    const rows = await page.evaluate((n) => { const { lab } = window; lab.show(n, 0); return Array.from({ length: lab.solutions() }, (_, i) => ({ on: lab.score(i, 0, 0), off: ([[12, 0], [-12, 0], [0, 12], [0, -12]] as const).map(([a, e]) => lab.score(i, a, e)) })); }, k);
    for (const [i, r] of rows.entries()) { console.log(`${`${k} ${i}`.padEnd(22)} ${r.on.toFixed(3)}  ${Math.max(...r.off).toFixed(3)}`); expect.soft(r.on, `${k} ${i} solved`).toBeGreaterThanOrEqual(SOLVED); expect.soft(Math.max(...r.off), `${k} ${i} 12 degrees off`).toBeLessThanOrEqual(BROKEN); }
  }
});
test('coloured light assembles into the cover, and falls apart', async () => {
  for (const k of await page.evaluate(() => window.lab.names.filter((n) => n.startsWith('work-')))) {
    const [on, off] = await page.evaluate(async (n) => [await window.lab.picture(n), await window.lab.picture(n, 12)], k);
    expect.soft(on!, `${k} mean colour error`).toBeLessThan(0.05); expect.soft(off!, `${k} 12 degrees off`).toBeGreaterThan(0.2);
  }
});
