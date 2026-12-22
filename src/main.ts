/** Entry. Pages work as plain HTML; this adds routing, and on the home page the plaza. */
import { me, ui } from './content/site';
import { featured } from './ui/data';
import { esc, head, missing, pageFor } from './ui/templates';
import { wordFromUrl } from './ui/word';
import type { Plaza } from './scene/plaza';

const root = document.documentElement, app = document.getElementById('app')!;
const still = matchMedia('(prefers-reduced-motion: reduce)');
history.scrollRestoration = 'manual';
let plaza: Plaza | null = null, home: Node[] | null = null, path = location.pathname.replace(/\/+$/, '') || '/', busy = false;

const isHome = () => path === '/';
const say = (s: string) => { document.querySelector('[data-announce]')!.textContent = s; };
const flat = () => { root.classList.add('flat'); root.classList.remove('plaza'); root.dataset.ready = '1'; document.querySelector('.stack details')?.setAttribute('open', ''); };
const saveY = () => { if (isHome()) history.replaceState({ ...(history.state ?? {}), y: plaza?.y ?? scrollY }, ''); };
addEventListener('pagehide', saveY);

/** The browser's first WebGL context starts the graphics driver, and whoever asks waits for it. A worker asks, so the page never stalls. */
const warm = (): Promise<void> => new Promise((done) => {
  if (typeof OffscreenCanvas === 'undefined') return done();
  const end = () => { clearTimeout(t); w.terminate(); done(); }, w = new Worker(new URL('./scene/warm.worker.ts', import.meta.url), { type: 'module' }), t = setTimeout(end, 2500);
  w.onmessage = w.onerror = end;
});
const wake = async (): Promise<void> => {
  if (plaza || root.classList.contains('flat')) { plaza?.resume(); return; }
  // let the words appear first, then ask for the one context the plaza will use
  if (!root.dataset.ready) { await new Promise<void>((r) => { requestAnimationFrame(() => setTimeout(r, 0)); setTimeout(r, 400); }); await warm(); }
  if (!(document.getElementById('plaza') as HTMLCanvasElement).getContext('webgl2', { alpha: false, stencil: false, antialias: true, powerPreference: 'high-performance' })) return flat();
  try {
    const { Plaza } = await import('./scene/plaza');
    plaza = new Plaza({ canvas: document.getElementById('plaza') as HTMLCanvasElement, still: still.matches, word: wordFromUrl(location.search), startY: (history.state as { y?: number } | null)?.y ?? null, hash: location.hash, onLost: () => { plaza?.stop(); plaza = null; flat(); }, say });
    await plaza.start();
  } catch (e) { console.warn('The plaza could not start, showing the flat version.', e); plaza?.stop(); plaza = null; flat(); }
};

/** Swap pages without losing the plaza. */
const show = async (to: string, o: { y?: number | null; hash?: string; fly?: boolean } = {}): Promise<void> => {
  const url = new URL(to, location.origin), next = url.pathname.replace(/\/+$/, '') || '/', page = pageFor(next), hash = o.hash ?? url.hash;
  if (next === path && isHome()) { if (hash) plaza ? plaza.goTo(hash.slice(1)) : document.getElementById(hash.slice(1))?.scrollIntoView(); else plaza ? plaza.goTo('top') : scrollTo(0, 0); return; }
  busy = true;
  const slug = next.startsWith('/work/') ? next.slice(6) : '';
  // the cover is what the camera flies into, so it must be ready to show when the camera gets there
  const art = page?.image && slug ? new Image() : null; if (art) art.src = page!.image!;
  const drawn = art ? Promise.race([art.decode().catch(() => undefined), new Promise((r) => setTimeout(r, 1500))]) : null;
  if (isHome()) { if (o.fly && plaza) await plaza.flyInto(featured.findIndex((p) => p.slug === slug)); plaza?.pause(); home = [...app.childNodes]; }
  await drawn;
  const swap = () => {
    path = next;
    if (next === '/' && home) app.replaceChildren(...home); else app.innerHTML = page?.body ?? missing();
    root.classList.toggle('reading', next !== '/');
    document.title = page ? new DOMParser().parseFromString(`<title>${head(page).split('<title>')[1]!.split('</title>')[0]!}</title>`, 'text/html').title : `${ui.missing.title}. ${me.name}`;
    if (next === '/') { if (plaza) plaza.land(hash ? null : (o.y ?? 0), hash.slice(1)); else { void wake(); if (hash) document.getElementById(hash.slice(1))?.scrollIntoView(); else scrollTo(0, o.y ?? 0); } } else scrollTo(0, 0);
  };
  if (o.fly && plaza) swap(); else { root.classList.add('turning'); await new Promise((r) => setTimeout(r, still.matches ? 0 : 180)); swap(); root.classList.remove('turning'); }
  const h = app.querySelector<HTMLElement>(next === '/' ? '#main' : 'h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  say(document.title); busy = false;
};

addEventListener('click', (e) => {
  const a = (e.target as Element).closest('a'); if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target) return;
  const raw = a.getAttribute('href')!; if (raw === '#') { e.preventDefault(); return; }
  const url = new URL(a.href); if (url.origin !== location.origin || !(url.pathname === '/' || url.pathname.startsWith('/work/'))) return;
  if (a.classList.contains('skip')) return;
  e.preventDefault(); if (busy) return;
  if (a.dataset.back !== undefined && home && history.length > 1 && (history.state as { from?: string } | null)?.from === '/') { history.back(); return; }
  const same = (url.pathname.replace(/\/+$/, '') || '/') === path; saveY();
  const slug = a.dataset.open, i = slug ? featured.findIndex((p) => p.slug === slug) : -1;
  if (!(same && url.hash === location.hash)) history.pushState({ from: path }, '', url.pathname + url.hash);
  void show(url.href, { fly: !!plaza && isHome() && i >= 0 && !!a.closest('.piece') && !still.matches });
});
addEventListener('popstate', () => { void show(location.href, { y: (history.state as { y?: number } | null)?.y ?? 0, hash: (history.state as { y?: number } | null)?.y === undefined ? location.hash : '' }); });
addEventListener('click', async (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-copy]'); if (!b) return;
  try { await navigator.clipboard.writeText(b.dataset.copy!); b.textContent = ui.copied; } catch { const r = document.createRange(); r.selectNodeContents(b.previousElementSibling!); getSelection()?.removeAllRanges(); getSelection()?.addRange(r); b.textContent = ui.selected; }
  say(ui.emailCopied); setTimeout(() => { b.textContent = ui.copy; }, 2400);
});
const clock = () => { const el = document.querySelector('[data-local]'); if (el) el.innerHTML = `${esc(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: me.timezone }).format(new Date()))} in ${esc(me.city)}`; };
clock(); setInterval(clock, 15000);

root.classList.toggle('reading', !isHome());
if (isHome()) void wake(); else root.dataset.ready = '1';
Object.assign(window, { gnomon: { get plaza() { return plaza; } } });
