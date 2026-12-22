/** Joins the page to the world: scroll, pointer, keyboard, labels, the word. */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { projects, ui } from '../content/site';
import { TIERS } from '../gl/stage';
import type { ShardSet } from '../solver/solve';
import { tally } from '../ui/data';
import { Air } from '../ui/sound';
import { castable, cleanWord, linkForWord } from '../ui/word';
import { clamp } from './track';
import { ROD, World, type Layout, type SceneName } from './world';

interface Options { canvas: HTMLCanvasElement; still: boolean; word: string; startY: number | null; hash: string; onLost: () => void; say: (s: string) => void }
const $ = <T extends HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s)!;
const $$ = <T extends HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll<T>(s)];
const root = document.documentElement;
gsap.registerPlugin(ScrollTrigger);

export class Plaza {
  readonly world: World;
  private lenis: Lenis | null = null;
  private running = false; private asleep = false; private last = 0; private dpr: number; private slow = 0; private quick = 0;
  private opening = { k: 1 }; private stopAt = -1; private rung = -1; private air = new Air(); private worker: Worker | null = null; private ask = 0; private word = '';
  private abort = new AbortController(); private tier: number; private wake = true; private seen = -1; private filter = ''; private pending: { word: string; now: boolean } | null = null; private size = ''; private idle = 0; private crisp = false; private taps = 14; private cards: HTMLElement[] = []; private cuts: number[] = []; private lid = 0; private intro = 0; private spent = false;
  frames: number[] = [];

  constructor(private o: Options) {
    const coarse = matchMedia('(pointer: coarse)').matches, q = new URLSearchParams(location.search).get('tier'), mem = (navigator as { deviceMemory?: number }).deviceMemory ?? 8, cores = navigator.hardwareConcurrency ?? 8;
    this.tier = q ? clamp(+q || 0, 0, 2) : coarse ? (cores >= 8 && mem >= 6 ? 1 : 0) : cores >= 12 && mem >= 8 && innerWidth * innerHeight < 3e6 ? 2 : 1;
    this.dpr = Math.min(devicePixelRatio, TIERS[this.tier]!.dpr);
    this.world = new World(o.canvas, this.tier); this.world.portrait = innerWidth / innerHeight < 0.9;
    o.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); o.onLost(); }, { signal: this.abort.signal });
  }
  get y(): number { return this.lenis?.scroll ?? scrollY; }

  async start(): Promise<void> {
    const { world, o } = this; root.classList.add('plaza'); this.fit();
    await world.first((k) => { root.style.setProperty('--dawn', String(k)); });
    if (!o.still) {
      this.glide();
    }
    const target = o.hash.slice(1), y = o.startY ?? (target ? this.targetOf(target) : 0);
    if (o.word) this.build(o.word, true);
    if (y) this.jump(y);
    this.opening.k = y || o.still ? 0 : 1; this.running = true; this.bind(); this.fit(); this.sections(); // fit again: the window may have changed while the first screen loaded
    root.classList.add('lit'); root.dataset.ready = '1';
    if (this.opening.k) gsap.to(this.opening, { k: 0, duration: 4.2, ease: 'power2.inOut', onUpdate: () => { this.wake = true; }, onComplete: () => { root.dataset.open = '1'; } }); else root.dataset.open = '1';
    if (o.still) this.snap(true); else requestAnimationFrame(this.loop);
    await world.rest(); this.arrange(); this.wake = true; root.dataset.full = '1'; if (o.still) this.snap(true);
  }
  /** Smooth scrolling belongs to the plaza only. It is taken down on other pages, which scroll natively. */
  private glide(): void { this.lenis?.destroy(); this.lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9, autoRaf: false }); this.lenis.on('scroll', ScrollTrigger.update); }
  // ── layout ──
  private fit(): void {
    const w = innerWidth, h = innerHeight; if (`${w}x${h}` === this.size) return; this.size = `${w}x${h}`;
    this.world.resize(w, h, this.dpr); this.measure();
  }
  private measure(): void {
    const top = (e: HTMLElement) => e.getBoundingClientRect().top + scrollY, y = {} as Layout['y'], h = {} as Layout['h'];
    for (const s of $$('[data-scene]')) { const k = s.dataset.scene as SceneName; y[k] = top(s); h[k] = s.offsetHeight; }
    this.cards = $$('.home .hold, .piece .card, .opening .card, .idea'); this.cuts = this.cards.map(() => -1); this.lid = $('.mark').getBoundingClientRect().bottom + 8; { const r = $('.hero h1').getBoundingClientRect(); this.intro = r.bottom + scrollY - this.lid; }
    this.world.setLayout({ vh: innerHeight, y, h, pieces: $$('[data-piece]').map(top) }); this.wake = true;
  }
  private targetOf(id: string): number {
    if (id === 'top') return 0; const e = document.getElementById(id); if (!e) return 0;
    return Math.round(e.getBoundingClientRect().top + scrollY + (e.classList.contains('piece') ? innerHeight * 0.05 : id === 'services' || id === 'stack' ? innerHeight * 0.2 : id === 'about' ? (e.offsetHeight - innerHeight) * 0.9 : 2));
  }
  goTo(id: string, focus = true): void {
    const y = this.targetOf(id || 'top'); gsap.killTweensOf(this.opening); this.opening.k = 0;
    if (!this.lenis) { scrollTo(0, y); this.snap(); } else this.lenis.scrollTo(y, { duration: clamp(Math.abs(y - this.y) / 4200, 1.1, 3.4), easing: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2), force: true });
    const e = focus && document.getElementById(id); if (e) { e.tabIndex = -1; e.focus({ preventScroll: true }); }
  }
  private jump(y: number): void { scrollTo(0, y); this.lenis?.scrollTo(y, { immediate: true, force: true }); this.wake = true; }

  // ── going in and out of a picture ──
  async flyInto(i: number): Promise<void> {
    if (i < 0) return; const w = this.world; w.fly.into = i; this.lenis?.stop(); root.classList.add('flying');
    await gsap.to(w.fly, { t: 1, duration: 1.35, ease: 'power3.inOut', onUpdate: () => { this.wake = true; } });
  }
  pause(): void { this.asleep = true; this.air.hush(); this.lenis?.destroy(); this.lenis = null; setTimeout(() => root.classList.remove('flying'), 60); }
  resume(): void { this.asleep = false; }
  land(y: number | null, id: string): void {
    this.asleep = false; if (!this.o.still) this.glide(); this.size = ''; this.fit(); ScrollTrigger.refresh(); this.jump(y ?? this.targetOf(id || 'top')); this.lit(); this.last = 0;
    if (this.world.fly.t > 0) gsap.fromTo(this.world.fly, { t: 1 }, { t: 0, duration: 1.2, ease: 'power3.inOut', onUpdate: () => { this.wake = true; } });
    if (this.o.still) this.snap(true);
  }

  // ── frame ──
  private loop = (now: number): void => {
    if (!this.running) return; requestAnimationFrame(this.loop);
    if (this.asleep || document.hidden) { this.last = 0; return; }
    const raw = this.last ? now - this.last : 16, dt = Math.min(0.05, raw / 1000); this.last = now;
    this.lenis?.raf(now);
    const y = this.y, moving = this.world.tick(dt, false);
    if (y !== this.seen || moving || this.wake) { this.seen = y; this.wake = false; this.idle = 0; this.fine(false); this.draw(y); this.pace(raw); }
    else if (++this.idle === 9 && this.fine(true)) this.draw(y);
  };
  private draw(y: number): void { this.world.render(y - this.opening.k * this.world.overture); this.lit(); this.labels(); this.tuck(); this.ring(y); }
  /** Once everything is at rest, one frame at full resolution. The first movement goes back to the working one. */
  private fine(on: boolean): boolean {
    const max = Math.min(devicePixelRatio, TIERS[this.tier]!.dpr), taps = this.world.stage.u.uTaps as { value: number };
    if (on === this.crisp || (on && this.dpr >= max && taps.value >= 14)) return false;
    this.crisp = on; if (on) { this.taps = taps.value; taps.value = 14; } else taps.value = this.taps;
    if (this.dpr < max) this.world.resize(innerWidth, innerHeight, on ? max : this.dpr); return true;
  }
  /** Cards leave behind an edge just under the header instead of sliding through the name. */
  private tuck(): void {
    const line = this.lid; this.cards.map((e) => e.getBoundingClientRect()).forEach((r, i) => {
      const t = r.bottom < 0 || r.top >= line ? 0 : Math.min(r.height, Math.round(line - r.top)); if (this.cuts[i] === t) return;
      this.cuts[i] = t; this.cards[i]!.style.clipPath = t ? `inset(${t}px -100vw -100vh)` : '';
    });
    const top = this.y < this.intro; if (root.hasAttribute('data-top') !== top) root.toggleAttribute('data-top', top);
  }
  /** Keep the frame rate by giving up resolution, then get it back when there is room. */
  private pace(ms: number): void {
    if (ms > 250) return; this.frames.push(ms); if (this.frames.length > 600) this.frames.shift();
    if (new URLSearchParams(location.search).has('tier')) return;
    if (ms > 21) { this.slow++; this.quick = 0; } else { this.quick++; this.slow = Math.max(0, this.slow - 0.34); }
    const max = Math.min(devicePixelRatio, TIERS[this.tier]!.dpr);
    const taps = this.world.stage.u.uTaps as { value: number };
    if (this.slow > 14 && taps.value > 7) { taps.value = 7; this.slow = 0; } // softer shadows cost most and are missed least
    else if (this.slow > 14 && this.dpr > 0.65) { this.dpr = Math.max(0.65, this.dpr - 0.15); this.slow = 0; this.world.resize(innerWidth, innerHeight, this.dpr); }
    else if (this.quick > 480 && this.dpr < max) { this.dpr = Math.min(max, this.dpr + 0.1); this.quick = 0; this.world.resize(innerWidth, innerHeight, this.dpr); }
  }
  /** Things on the page that follow the time of day. */
  private lit(): void {
    const w = this.world, h = w.hourNow, c = h + (w.active === 'contact' ? 0 : w.nudge.x / 15), t = $('[data-clock]'), s = `${String(Math.floor(c)).padStart(2, '0')}:${String(Math.floor(((c % 1) * 60) / 10) * 10).padStart(2, '0')}`; // the sun by hand is time by hand: fifteen degrees an hour
    if (t.textContent !== s) t.textContent = s;
    const tone = h > 18.95 ? 'night' : 'day'; if (root.dataset.tone !== tone) root.dataset.tone = tone;
    const spent = w.active === 'work' && w.pastWork; if (root.dataset.scene !== w.active || this.spent !== spent) { this.spent = spent; root.dataset.scene = w.active; const box = $('[data-sunbox]'); box.hidden = spent || !['hero', 'work', 'contact'].includes(w.active); $('.turn').hidden = w.active === 'contact'; $('label', box).textContent = w.active === 'contact' ? ui.torch : ui.sun; }
    const r = $<HTMLInputElement>('#sun'), n = w.active === 'contact' ? w.torchHand : w.nudge, k = w.active === 'contact' ? 30 : 1;
    if (!n.held) { const v = Math.round(n.x * k * 2) / 2; if (+r.value !== v) { r.value = String(v); r.setAttribute('aria-valuetext', says(v)); } }
  }
  private labels(): void {
    const w = this.world, off = document.querySelector(`.${w.active} .hold`)?.getBoundingClientRect().top ?? 0; // labels belong to the ground, not to the page sliding past
    const set = (e: HTMLElement, p: { x: number; y: number; on: boolean }) => { e.style.transform = `translate(${p.x.toFixed(1)}px, ${(p.y - off).toFixed(1)}px)`; e.classList.toggle('on', p.on); };
    // a label never shows through, or half behind, a card that is sliding over the ground
    const over = w.active === 'stack' || w.active === 'archive' ? $$(`.${w.active} .card, .${w.active} .turn:not(.away)`).map((e) => e.getBoundingClientRect()) : [];
    const clear = (e: HTMLElement, p: { x: number; y: number; on: boolean }, x0: number, x1: number, y0: number, y1: number) => {
      const b = (e.firstElementChild as HTMLElement).offsetWidth;
      return { ...p, on: p.on && !over.some((r) => p.x + x1 * b > r.left && p.x + x0 * b < r.right && p.y + y1 > r.top && p.y + y0 < r.bottom) };
    };
    if (w.active === 'stack') $$('.rods li').forEach((e, i) => { if (w.portrait) set(e, clear(e, w.project('stack', ROD.x - 0.55, 0, w.rodZ(i)), -1, 0, -13, 13)); else { const p = w.tipAt(i); set(e, clear(e, { ...p, x: p.x + (tally[i]!.used.length > 9 ? 13 : 3) }, 0, 1, -13, 13)); } }); // names at the foot on a phone, at the shadow's tip where there is room
    if (w.active === 'stack') $$('.counts span').forEach((e, i) => { const p = w.tipAt(i); set(e, { ...p, on: p.on && !over.some((r) => p.x + 24 > r.left && p.x - 12 < r.right && p.y + 12 > r.top && p.y - 12 < r.bottom) }); });
    if (w.active === 'about') { const lid = w.portrait ? (document.querySelector('.about .card')?.getBoundingClientRect().top ?? 1e9) - 18 : 1e9; const at = $$('[data-mark]').map((_, i) => w.markAt(i)), apart = at.every((m, i) => !i || Math.hypot(m.x - at[i - 1]!.x, m.y - at[i - 1]!.y) > 27); $$('[data-mark]').forEach((e, i) => { const m = at[i]!; set(e, { ...m, on: m.on && m.y < lid && apart }); e.classList.toggle('reached', w.reached(i)); }); $$('[data-year]').forEach((e, i) => e.classList.toggle('reached', w.reached(i))); }
    if (w.active === 'archive') { $('.turn').classList.toggle('away', Math.abs(off) > innerHeight * 0.04); $$('.objects > li').forEach((e, i) => { set(e, clear(e, w.objectAt(i), -0.5, 0.5, 2, 38)); }); }
  }
  private ring(y: number): void {
    if (!this.air.on) return; const k = this.world.stops().findIndex((s) => Math.abs(s.y - y) < innerHeight * 0.22); if (k >= 0 && k !== this.rung) this.air.tone(); if (k >= 0) this.rung = k;
  }
  /** Reduced motion: no travel. Each section is shown solved and pictures cross-fade. */
  private snap(now = false): void {
    const stops = this.world.stops(), y = scrollY; let best = 0; stops.forEach((s, i) => { if (Math.abs(s.y - y) < Math.abs(stops[best]!.y - y)) best = i; });
    if (best === this.stopAt && !now) return; const go = () => { this.world.tick(1, true); this.world.render(stops[best]!.y); this.lit(); this.labels(); };
    if (now || this.stopAt < 0) { this.stopAt = best; go(); return; }
    this.stopAt = best; this.o.canvas.classList.add('dim'); setTimeout(() => { go(); this.o.canvas.classList.remove('dim'); }, 220);
  }
  private refresh(): void { this.wake = true; if (this.o.still) this.snap(true); }

  private sections(): void {
    for (const a of $$<HTMLAnchorElement>('.bar nav a')) {
      const id = a.hash.slice(1), e = document.getElementById(id); if (!e) continue;
      ScrollTrigger.create({ trigger: e, start: 'top 60%', end: 'bottom 60%', onToggle: (s) => { if (s.isActive) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); } });
    }
  }

  // ── hands ──
  private bind(): void {
    const { world: w } = this, sig = { signal: this.abort.signal }, sun = $<HTMLInputElement>('#sun'); let idle = 0;
    let rz = 0; addEventListener('resize', () => { const touchBar = matchMedia('(pointer: coarse)').matches && this.size.split('x')[0] === String(innerWidth); if (touchBar) return; clearTimeout(rz); rz = window.setTimeout(() => { if (this.asleep) return; this.fit(); ScrollTrigger.refresh(); this.refresh(); }, 120); }, sig);
    addEventListener('scroll', () => { if (this.o.still && !this.asleep) { this.snap(); this.tuck(); } }, { ...sig, passive: true });
    const hand = () => (w.active === 'contact' ? w.torchHand : w.nudge), scale = () => (w.active === 'contact' ? 1 / 30 : 1);
    const free = () => { const h = hand(); h.held = false; this.wake = true; if (this.o.still) { h.x = h.y = 0; this.snap(true); } };
    sun.addEventListener('input', () => { const h = hand(); h.held = true; h.tx = +sun.value * scale(); sun.setAttribute('aria-valuetext', says(+sun.value)); clearTimeout(idle); idle = window.setTimeout(free, 1800); this.refresh(); }, sig);
    sun.addEventListener('pointerup', () => { clearTimeout(idle); free(); }, sig); sun.addEventListener('blur', () => { clearTimeout(idle); free(); }, sig);
    // dragging anywhere on open ground moves the light; vertical swipes always scroll
    let id = -1, x0 = 0, y0 = 0, a0 = 0, mode: '' | 'light' | 'turn' = '';
    addEventListener('pointerdown', (e) => {
      if (this.asleep || e.button || (e.target as Element).closest('a,button,input,label,summary,table,.plate,.foot,.intro')) return;
      id = e.pointerId; x0 = e.clientX; y0 = e.clientY; mode = '';
      if (w.active === 'archive') { let b = -1, d = 90; projects.forEach((_, i) => { if (!w.objectOn(i)) return; const p = w.objectAt(i), q = Math.abs(p.x - e.clientX); if (q < d) { d = q; b = i; } }); if (b >= 0 && b !== w.selected) this.choose(b, false); a0 = w.turnOf(w.selected); }
    }, sig);
    addEventListener('pointermove', (e) => {
      if (this.asleep) return;
      if (w.active === 'contact' && e.pointerType === 'mouse' && id < 0) { if ((e.target as Element).closest('.plate')) { w.torchHand.held = false; } else { w.torchHand.held = true; w.torchHand.tx = magnet((e.clientX / innerWidth) * 2 - 1); w.torchHand.ty = magnet(1 - (e.clientY / innerHeight) * 2) * 0.6; } this.wake = true; clearTimeout(idle); idle = window.setTimeout(() => { w.torchHand.held = false; this.wake = true; }, 2600); return; }
      if (e.pointerId !== id) return; const dx = e.clientX - x0, dy = e.clientY - y0;
      if (!mode) { if (Math.hypot(dx, dy) < 6) return; if (e.pointerType !== 'mouse' && Math.abs(dy) > Math.abs(dx)) { id = -1; return; } mode = w.active === 'archive' ? 'turn' : 'light'; root.classList.add('grab'); }
      if (mode === 'turn') { const v = clamp(a0 + dx * 0.45, -90, 90); w.turn(w.selected, Math.abs(v) < 4 ? 0 : v); $<HTMLInputElement>('#turn').value = String(Math.round(v)); }
      else { const h = hand(); h.held = true; const k = w.active === 'contact' ? 2.2 / innerWidth : 70 / innerWidth; h.tx = clamp(dx * k, -34 * (w.active === 'contact' ? 1 / 30 : 1), 34 * (w.active === 'contact' ? 1 / 30 : 1)); h.ty = e.pointerType === 'mouse' ? clamp(-dy * k * 0.5, -14, 20) * (w.active === 'contact' ? 1 : 1) : 0; }
      this.refresh();
    }, sig);
    const up = (e: PointerEvent) => { if (e.pointerId !== id) return; id = -1; if (mode === 'light') free(); mode = ''; root.classList.remove('grab'); };
    addEventListener('pointerup', up, sig); addEventListener('pointercancel', up, sig);
    // stack
    const rod = (i: number) => { const t = tally[i]!; $$('[data-rod]').forEach((b, k) => b.setAttribute('aria-pressed', String(k === i))); $('[data-used]').innerHTML = ''; const b = document.createElement('b'); b.textContent = `${t.name}, ${t.used.length}: `; $('[data-used]').append(b, `${t.used.map((p) => p.title).join(', ')}.`); w.pickRod(i); this.refresh(); };
    $$('[data-rod]').forEach((b, i) => b.addEventListener('click', () => rod(i), sig)); 
    // archive
    $$('[data-object]').forEach((b, i) => { b.addEventListener('click', () => this.choose(i, true), sig); });
    $$('.filters [data-kind]').forEach((b) => b.addEventListener('click', () => { this.filter = b.dataset.kind!; $$('.filters [data-kind]').forEach((q) => q.setAttribute('aria-pressed', String(q === b))); this.arrange(); this.refresh(); }, sig));
    $<HTMLInputElement>('#turn').addEventListener('input', (e) => { w.turn(w.selected, +(e.target as HTMLInputElement).value); this.refresh(); }, sig);
    // the open table is longer than a small screen: the wheel moves it before it moves the page
    const sheet = $('.stack .card');
    $('.stack details').addEventListener('toggle', () => { sheet.toggleAttribute('data-lenis-prevent', sheet.scrollHeight > sheet.clientHeight + 1); this.refresh(); }, sig);
    this.arrange();
    // tabbing into a section brings the sun with it, so what has the focus is also what is solved
    addEventListener('focusin', (e) => {
      const t = e.target as HTMLElement; if (this.asleep || t.tabIndex < 0 || !t.matches(':focus-visible')) return;
      const id = t.closest<HTMLElement>('.piece, section[data-scene]')?.id; if (id && Math.abs(this.targetOf(id) - this.y) > innerHeight * 0.3) this.goTo(id, false);
    }, sig);
    // sound
    $('[data-sound]').addEventListener('click', () => { const on = this.air.toggle(); $('[data-sound]').setAttribute('aria-pressed', String(on)); $('[data-sound-state]').textContent = on ? ui.on : ui.off; }, sig);
    // the word
    const field = $<HTMLInputElement>('#word'), form = $<HTMLFormElement>('[data-word]');
    field.addEventListener('input', () => { const c = cleanWord(field.value); if (c !== field.value.toUpperCase()) { field.value = c; this.tell(ui.letters); } }, sig);
    form.addEventListener('submit', (e) => { e.preventDefault(); const c = cleanWord(field.value).trim(); field.value = c; if (!castable(c)) { this.tell(ui.empty); field.focus(); return; } this.build(c, false); w.torchHand.held = false; if (w.portrait) { field.blur(); this.goTo('contact', false); } }, sig);
    $('[data-share]').addEventListener('click', async () => { const l = linkForWord(location.origin, this.word); try { await navigator.clipboard.writeText(l); this.tell(ui.shared); } catch { this.tell(l); } }, sig);
    $('[data-save]').addEventListener('click', () => { w.torchHand.x = w.torchHand.y = w.torchHand.tx = w.torchHand.ty = 0; w.tick(0, true); w.render(this.o.still ? w.stops().at(-1)!.y : this.y); this.o.canvas.toBlob((b) => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `${this.word.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'word'}-shadow.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); this.tell(ui.saved); }, 'image/png'); }, sig);
    $('[data-again]').addEventListener('click', () => { this.word = ''; w.setWord(null); $('[data-after]').hidden = true; field.value = ''; this.tell(''); field.focus(); this.refresh(); }, sig);
  }
  private tell(s: string): void { $('[data-said]').textContent = s; }
  private build(word: string, now: boolean): void {
    this.word = word; this.pending = { word, now }; this.worker ??= this.hire(); $<HTMLInputElement>('#word').value = word;
    this.worker.postMessage({ id: ++this.ask, word, portrait: this.world.portrait });
  }
  private hire(): Worker {
    const k = new Worker(new URL('./word.worker.ts', import.meta.url), { type: 'module' });
    k.onmessage = (e: MessageEvent<{ id: number; sets: ShardSet[]; shards: number; ms: number }>) => {
      if (e.data.id !== this.ask) return; const w = this.world; w.setWord(e.data.sets); if (w.word && (this.pending?.now || this.o.still)) w.word.piece.part.assemble.value = 1;
      this.tell(ui.solved(e.data.shards, Math.max(1, Math.round(e.data.ms)))); $('[data-after]').hidden = false; root.dataset.word = this.word; root.dataset.ms = e.data.ms.toFixed(1); this.refresh();
    };
    k.onerror = () => this.tell(ui.failed);
    return k;
  }
  private arrange(): void {
    const show = projects.map((p) => !this.filter || p.kind === this.filter); let s = this.world.selected; if (!show[s]) s = show.indexOf(true);
    $$('.objects > li').forEach((e, i) => { e.hidden = !show[i]; }); this.world.arrange(show, s); this.detail(s);
  }
  private choose(i: number, solve: boolean): void { this.world.arrange(projects.map((_, k) => this.world.objectOn(k)), i); if (!solve) this.world.turn(i, this.world.turnOf(i)); this.detail(i); this.refresh(); }
  private detail(i: number): void {
    $$('[data-object]').forEach((b, k) => b.setAttribute('aria-pressed', String(k === i))); $<HTMLInputElement>('#turn').value = String(this.world.turnOf(i));
    const li = $$('.objects > li')[i]!, d = $('[data-detail]'), h = document.createElement('h3'); h.textContent = projects[i]!.title; d.replaceChildren(h, ...[...$('.info', li).childNodes].map((n) => n.cloneNode(true)));
  }
  stop(): void { this.running = false; this.abort.abort(); this.lenis?.destroy(); this.worker?.terminate(); ScrollTrigger.getAll().forEach((t) => t.kill()); }
}
/** A soft pull towards the solution, so the phrase is easy to hold by hand. */
const magnet = (v: number): number => Math.sign(v) * Math.max(0, Math.abs(v) - 0.09) * 1.05;
const says = (deg: number): string => (deg ? (deg < 0 ? ui.left : ui.right)(Math.abs(deg)) : ui.atPlace);
