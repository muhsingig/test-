/** What a visitor does, on the production build. */
import AxeBuilder from 'axe-core';
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { contact, hero, me, projects, ui, work } from '../src/content/site';

const featured = projects.filter((p) => p.study), one = featured[0]!;
interface World { stops(): { y: number; name: string }[]; nudge: { x: number; held: boolean }; torchHand: { x: number }; active: string; turnOf(i: number): number; selected: number; word: unknown }
declare global { interface Window { gnomon: { plaza: { y: number; world: World; lenis?: { scrollTo(y: number, o: object): void } } | null } } }
const plaza = async (p: Page, url = '/') => { await p.goto(url); await p.waitForSelector('html[data-full]', { state: 'attached' }); };
const stop = async (p: Page, i: number) => { await p.evaluate((k) => { const z = window.gnomon.plaza!, y = z.world.stops().at(k)!.y; z.lenis ? z.lenis.scrollTo(y, { immediate: true }) : scrollTo(0, y); }, i); await p.waitForTimeout(350); };

let errors: string[] = [];
test.beforeEach(({ page }) => { errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); });
test.afterEach(() => { expect(errors).toEqual([]); });

test('the whole day scrolls past without an error', async ({ page }) => {
  await plaza(page); const n = await page.evaluate(() => window.gnomon.plaza!.world.stops().length);
  expect(n).toBe(18);
  for (let i = 0; i < n; i++) await stop(page, i);
  await expect(page.locator('#contact').getByRole('link', { name: me.email })).toBeInViewport();
});
test('open a project from the plaza, go back, land where you were', async ({ page }) => {
  await plaza(page); await stop(page, 2); const y = await page.evaluate(() => window.gnomon.plaza!.y);
  await page.locator(`#${one.slug} .btn`).click();
  await expect(page).toHaveURL(new RegExp(`/work/${one.slug}$`)); await expect(page.getByRole('heading', { level: 1 })).toHaveText(one.title); await expect(page.locator('img.cover')).toBeVisible();
  await page.mouse.move(640, 500); await page.mouse.wheel(0, 900); await expect.poll(() => page.evaluate(() => scrollY), { message: 'the case study scrolls by wheel' }).toBeGreaterThan(500);
  await page.goBack(); await expect(page.locator('#top h1')).toBeAttached(); await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBeGreaterThan(y - 3); expect(await page.evaluate(() => scrollY)).toBeLessThan(y + 3);
  await page.mouse.wheel(0, 600); await expect.poll(() => page.evaluate(() => scrollY), { message: 'the plaza scrolls again' }).toBeGreaterThan(y + 300);
  await page.goForward(); await expect(page.getByRole('heading', { level: 1 })).toHaveText(one.title);
  await page.reload(); await expect(page.getByRole('heading', { level: 1 })).toHaveText(one.title);
});
test('every case study opens directly, is complete, and leads to the next', async ({ page }) => {
  for (const [i, p] of featured.entries()) {
    const r = await page.goto(`/work/${p.slug}`); expect(r!.status()).toBe(200); await expect(page).toHaveTitle(new RegExp(`^${p.title}`));
    for (const t of [p.client ?? ui.concept(p.kind), p.study!.role, p.study!.problem, ...p.study!.approach, p.study!.outcome, ...p.study!.gallery.map((g) => g.caption), ...(p.study!.metrics ?? []).map((m) => m.value)].filter((t) => t !== undefined)) await expect(page.getByText(t, { exact: false }).first()).toBeAttached();
    const imgs = page.locator('main img'); for (let k = 0; k < (await imgs.count()); k++) { await imgs.nth(k).scrollIntoViewIfNeeded(); await expect.poll(() => imgs.nth(k).evaluate((e: HTMLImageElement) => e.naturalWidth), { message: `${p.slug} picture ${k}` }).toBeGreaterThan(100); }
    await expect(page.locator('a.next')).toHaveAttribute('href', `/work/${featured[(i + 1) % featured.length]!.slug}`);
  }
  expect((await page.goto('/#contact'))!.ok()).toBe(true); await expect(page.locator('#contact')).toBeAttached();
});
test('an address that does not exist says so', async ({ page }) => { await page.goto('/work/nothing'); await expect(page.getByRole('heading', { level: 1 })).toHaveText(ui.missing.heading); errors = errors.filter((e) => !e.includes('404')); });

test('drag the sun: it follows, then eases back', async ({ page }) => {
  await plaza(page); await stop(page, 0); const x = () => page.evaluate(() => window.gnomon.plaza!.world.nudge.x);
  await page.mouse.move(700, 600); await page.mouse.down(); await page.mouse.move(980, 600, { steps: 8 }); await expect.poll(x).toBeGreaterThan(6);
  await page.mouse.up(); await expect.poll(async () => Math.abs(await x()), { timeout: 8000 }).toBeLessThan(0.2);
});
test('the keyboard reaches everything and moves the sun', async ({ page }) => {
  await plaza(page); await page.keyboard.press('Tab'); await expect(page.locator('.skip')).toBeFocused();
  const names: string[] = []; for (let i = 0; i < 90; i++) { await page.keyboard.press('Tab'); names.push(await page.evaluate(() => { const e = document.activeElement!; return e.id || e.textContent!.trim(); })); }
  for (const n of [hero.cta, me.email, ...featured.map((p) => p.title), work.open, ui.table, ui.build, 'word', 'sun', 'turn']) expect(names.some((q) => q.startsWith(n)), n).toBe(true);
  await stop(page, 0); await page.locator('#sun').focus(); for (let i = 0; i < 16; i++) await page.keyboard.press('ArrowRight');
  await expect(page.locator('#sun')).toHaveAttribute('aria-valuetext', ui.right(8)); await expect.poll(() => page.evaluate(() => window.gnomon.plaza!.world.nudge.x)).toBeGreaterThan(4);
  expect(await page.locator('#sun').evaluate((e) => getComputedStyle(e.closest('.plate')!).outlineStyle + getComputedStyle(e).outlineStyle)).toContain('solid');
});
test('rods list their projects, the table says the same', async ({ page }) => {
  await plaza(page); await stop(page, 14); await page.locator('[data-rod="1"]').click(); const said = await page.locator('[data-used]').textContent();
  await page.locator('.stack summary').click(); const row = page.locator('.stack tbody tr').nth(1); expect(said).toContain((await row.locator('td').nth(1).textContent())!); expect(said).toContain((await row.locator('th').textContent())!);
});
test('the open table shows every row on a laptop', async ({ page }) => {
  await plaza(page); await stop(page, 14); await page.locator('.stack summary').click(); await page.waitForTimeout(200);
  const [last, card] = await page.evaluate(() => [document.querySelector('.stack tbody tr:last-child')!, document.querySelector('.stack .card')!].map((e) => e.getBoundingClientRect().bottom)); expect(last!).toBeLessThanOrEqual(card!);
});
test('filter the table, turn an object', async ({ page }) => {
  await plaza(page); await stop(page, 16); await page.locator('.filters [data-kind="Platform"]').click();
  await expect(page.locator('.objects > li:not([hidden])')).toHaveCount(projects.filter((p) => p.kind === 'Platform').length);
  await expect(page.locator('[data-detail] h3')).toHaveText(projects.find((p) => p.kind === 'Platform')!.title);
  await page.locator('#turn').fill('30'); expect(await page.evaluate(() => { const w = window.gnomon.plaza!.world; return w.turnOf(w.selected); })).toBe(30);
});
test('a word is solved in time, off the main thread, and its link rebuilds it', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']); await plaza(page); await stop(page, -1);
  await page.locator('#word').fill('wwwwwwwwwwww'); await page.getByRole('button', { name: ui.build }).click();
  await expect(page.locator('html')).toHaveAttribute('data-word', 'WWWWWWWWWWWW'); const ms = +(await page.locator('html').getAttribute('data-ms'))!; console.log(`12 characters: ${ms} ms in the worker`); expect(ms).toBeLessThan(500); expect(page.workers()).toHaveLength(1);
  const file = page.waitForEvent('download'); await page.getByRole('button', { name: ui.save }).click(); expect((await file).suggestedFilename()).toBe('wwwwwwwwwwww-shadow.png');
  await page.getByRole('button', { name: ui.share }).click(); await expect(page.locator('[data-said]')).toHaveText(ui.shared); const link = await page.evaluate(() => navigator.clipboard.readText());
  await plaza(page, link); await expect(page.locator('html')).toHaveAttribute('data-word', 'WWWWWWWWWWWW'); await expect(page.locator('#word')).toBeInViewport();
});
test('a hostile link is only ever text', async ({ page }) => {
  await plaza(page, `/?w=${encodeURIComponent('"><img src=x onerror=window.pwned=1>')}#contact`); await expect(page.locator('html')).toHaveAttribute('data-word', /^[A-Z0-9 =]{1,12}$/);
  expect(await page.evaluate(() => 'pwned' in window)).toBe(false); expect(await page.locator('img[src="x"]').count()).toBe(0);
});
test('sound is off until asked for', async ({ page }) => { await plaza(page); const b = page.locator('[data-sound]'); await expect(b).toHaveAttribute('aria-pressed', 'false'); await b.click(); await expect(b).toHaveAttribute('aria-pressed', 'true'); await b.click(); await expect(b).toHaveAttribute('aria-pressed', 'false'); });

test.describe('phone', () => {
  test.use({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const finger = async (page: Page) => {
    const cdp = await page.context().newCDPSession(page), at = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    return async (dx: number, dy: number) => { await at('touchStart', 140, 600); for (let i = 1; i <= 16; i++) { await at('touchMove', 140 + (dx * i) / 16, 600 + (dy * i) / 16); await page.waitForTimeout(16); } await at('touchEnd'); };
  };
  test('a finger on the plaza still scrolls, sideways moves the sun, nothing overflows', async ({ page }) => {
    await plaza(page); const swipe = await finger(page);
    await swipe(0, -400); await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(250);
    await stop(page, 0); const seen = page.evaluate(() => new Promise<number>((done) => { let m = 0; const t = performance.now(), f = () => { m = Math.max(m, Math.abs(window.gnomon.plaza!.world.nudge.x)); if (performance.now() - t > 1500) done(m); else requestAnimationFrame(f); }; f(); }));
    await swipe(150, 0); expect(await seen).toBeGreaterThan(3);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
  test('labels never print over a card while it slides past', async ({ page }) => {
    await plaza(page); let seen = 0;
    for (const id of ['stack', 'archive']) for (let k = -0.6; k <= 1.5; k += 0.1) {
      const r = await page.evaluate(async ([id, k]) => {
        const s = document.getElementById(id as string)!, y = s.getBoundingClientRect().top + scrollY + innerHeight * (k as number); window.gnomon.plaza!.lenis!.scrollTo(y, { immediate: true });
        await new Promise((r) => setTimeout(r, 90)); const vis = (e: Element) => getComputedStyle(e).visibility === 'visible' && getComputedStyle(e).opacity !== '0';
        const labels = [...s.querySelectorAll('.rods button, .objects button')].filter(vis).map((e) => e.getBoundingClientRect()), cards = [...s.querySelectorAll('.card, .turn:not(.away)')].filter(vis).map((e) => e.getBoundingClientRect());
        return { n: labels.length, bad: labels.filter((a) => cards.some((c) => a.right > c.left + 1 && a.left < c.right - 1 && a.bottom > c.top + 3 && a.top < c.bottom - 3)).length };
      }, [id, k] as const);
      seen += r.n; expect(r.bad, `${id} at ${k.toFixed(1)}`).toBe(0);
    }
    expect(seen).toBeGreaterThan(40);
  });
  test('the list of work fits the screen it lands on', async ({ page }) => {
    for (const size of [{ width: 375, height: 667 }, { width: 375, height: 790 }, { width: 1280, height: 640 }, { width: 1280, height: 845 }]) {
      await page.setViewportSize(size); await plaza(page); await page.locator('.bar a[href$="#work"]').click(); await page.waitForTimeout(3600);
      const r = await page.locator('.index').evaluate((e) => ({ top: e.getBoundingClientRect().top, bottom: e.getBoundingClientRect().bottom, lid: document.querySelector('.bar')!.getBoundingClientRect().bottom - 12, vh: innerHeight }));
      expect(r.top, `${size.width}x${size.height} top`).toBeGreaterThanOrEqual(r.lid); expect(r.bottom, `${size.width}x${size.height} bottom`).toBeLessThanOrEqual(r.vh);
    }
  });
  test('a word built on a phone comes into view', async ({ page }) => {
    await plaza(page); await page.locator('#word').scrollIntoViewIfNeeded(); await page.locator('#word').fill('MUSEUM'); await page.getByRole('button', { name: ui.build }).tap();
    await expect.poll(() => page.evaluate(() => document.querySelector('.contact .card')!.getBoundingClientRect().top / innerHeight), { timeout: 8000, message: 'the cards make room for the wall' }).toBeGreaterThan(0.5);
  });
  test('open a project by touch and come back', async ({ page }) => { await plaza(page); await stop(page, 2); await page.locator(`#${one.slug} .btn`).tap(); await expect(page.locator('main.case h1')).toHaveText(one.title); await (await finger(page))(0, -400); await expect.poll(() => page.evaluate(() => scrollY), { message: 'the case study scrolls by touch' }).toBeGreaterThan(250); await page.goBack(); await expect(page.locator(`#${one.slug} .btn`)).toBeInViewport(); });
});

test.describe('without the plaza', () => {
  const complete = async (page: Page) => {
    await expect(page.getByRole('heading', { level: 1 })).toContainText(me.name);
    for (const p of projects) await expect(page.getByText(p.title, { exact: true }).first()).toBeVisible();
    for (const p of featured) await expect(page.locator(`#${p.slug} .btn`)).toBeVisible();
    await expect(page.locator('#contact').getByRole('link', { name: me.email })).toBeVisible(); await expect(page.locator('#h-contact')).toHaveText(contact.heading);
  };
  test('no WebGL', async ({ page }) => {
    await page.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, t: string, ...a: unknown[]) { return /webgl/.test(t) ? null : (g as (...x: unknown[]) => unknown).call(this, t, ...a); } as never; });
    await page.goto('/'); await expect(page.locator('html.flat')).toBeAttached(); await complete(page); await expect(page.locator('.stack table')).toBeVisible();
  });
  test('context lost halfway', async ({ page }) => {
    await plaza(page); await stop(page, 5); await page.evaluate(() => (document.querySelector('#plaza') as HTMLCanvasElement).getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext());
    await expect(page.locator('html.flat')).toBeAttached(); await complete(page); errors = errors.filter((e) => !/context/i.test(e));
  });
  test('no script', async ({ browser }) => { const c = await browser.newContext({ javaScriptEnabled: false }), page = await c.newPage(); await page.goto('/'); await complete(page); await c.close(); });
});
test('turning the window while the page loads still gives the right name sculpture', async ({ page }) => {
  for (const [when, from, to] of [['html.plaza', [500, 900], [1280, 800]], ['html[data-ready]', [500, 900], [1280, 800]], ['html.plaza', [1280, 800], [500, 900]]] as const) {
    await page.setViewportSize({ width: from[0], height: from[1] }); await page.goto('/'); await page.waitForSelector(when, { state: 'attached' });
    await page.setViewportSize({ width: to[0], height: to[1] }); await page.waitForSelector('html[data-ready]', { state: 'attached' });
    const tall = to[0] < to[1]; await page.waitForFunction((t) => { const h = (window.gnomon.plaza!.world as never as { hero: Record<string, { group: { visible: boolean } } | null> }).hero; return h[t ? 'tall' : 'wide']?.group.visible === true && !h[t ? 'wide' : 'tall']?.group.visible; }, tall, { timeout: 3000 });
    expect(await page.evaluate(() => { const c = document.querySelector('canvas')!; return Math.abs(c.width / c.height - innerWidth / innerHeight); }), `${when} ${to}`).toBeLessThan(0.03);
  }
});
test('reduced motion: every section is already solved and nothing travels', async ({ browser }) => {
  const c = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1280, height: 800 } }), page = await c.newPage(); await plaza(page);
  expect(await page.evaluate(() => window.gnomon.plaza!.lenis === undefined || window.gnomon.plaza!.lenis === null)).toBe(true);
  for (const i of [0, 2, 5, 13, 16, 17]) { await stop(page, i); await page.waitForTimeout(400); expect(Math.abs(await page.evaluate(() => window.gnomon.plaza!.world.nudge.x))).toBe(0); }
  await c.close();
});
test('axe finds nothing at any time of day or on a case study', async ({ page }) => {
  void AxeBuilder; const source = readFileSync('node_modules/axe-core/axe.min.js', 'utf8');
  const run = async (where: string) => { const v = await page.evaluate(async () => { const r = await (window as never as { axe: { run(o: object): Promise<{ violations: { id: string; nodes: { html: string }[] }[] }> } }).axe.run({ runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] }); return r.violations.map((q) => `${q.id}: ${q.nodes.slice(0, 2).map((n) => n.html.slice(0, 110)).join(' | ')}`); }); expect.soft(v, where).toEqual([]); };
  await plaza(page); await page.evaluate(source); for (const i of [0, 2, 13, 14, 15, 16, 17]) { await stop(page, i); await page.waitForTimeout(500); await run(`stop ${i}`); }
  await page.goto(`/work/${one.slug}`); await page.evaluate(source); await run('case study');
});
