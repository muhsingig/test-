/** Every page as a pure function of site.ts. The build prerenders with these; the browser re-renders with the same ones. */
import { about, archive, contact, footer, hero, me, noon, projects, seo, stack, ui, work, type Project } from '../content/site';
import { cover, featured, kinds, tally, type Study } from './data';
import { MAX_WORD } from './word';

const ENT: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s: string | number): string => String(s).replace(/[&<>"']/g, (c) => ENT[c]!);
const list = <T,>(a: readonly T[], f: (x: T, i: number) => string) => a.map(f).join('');
const mail = `mailto:${me.email}?subject=${encodeURIComponent(ui.subject)}`;

export const header = (): string => `
<a class="skip" href="#main">${esc(ui.skip)}</a>
<header class="bar">
  <a class="plate mark" href="/" data-home>${esc(me.name)}</a>
  <nav class="plate" aria-label="${esc(ui.nav.label)}">
    <a href="/#work">${esc(ui.nav.work)}</a><a href="/#services">${esc(ui.nav.services)}</a><a href="/#about">${esc(ui.nav.about)}</a><a href="/#contact">${esc(ui.nav.contact)}</a>
  </nav>
  <p class="plate clock" aria-hidden="true"><span data-clock>07:00</span></p>
</header>`;

/** Client and year for real work, or plainly "concept". */
const credit = (p: Project) => (p.client ? [p.client, p.year].filter(Boolean).join(', ') : ui.concept(p.kind));
const shot = (p: Study, g: Study['study']['gallery'][number], wide = false) => `<figure${wide ? ' class="wide"' : ''}><img src="/art/${esc(p.slug)}/${g.file}.webp" alt="${esc(g.caption)}" width="1600" height="1000" loading="lazy" decoding="async"><figcaption>${esc(g.caption)}</figcaption></figure>`;
const fact = (k: string, v: string | number | undefined) => (v ? `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>` : '');

const projectCard = (p: Study, i: number) => `
<article class="piece" id="${esc(p.slug)}" data-piece="${i}" aria-labelledby="t-${esc(p.slug)}">
  <div class="plate card">
    <h3 id="t-${esc(p.slug)}"><a href="/work/${esc(p.slug)}" data-open="${esc(p.slug)}">${esc(p.title)}</a></h3>
    <p class="meta">${esc(credit(p))}</p>
    <p class="sum">${esc(p.summary)}</p>
    <p><a class="btn" href="/work/${esc(p.slug)}" data-open="${esc(p.slug)}" aria-label="${esc(work.open)}: ${esc(p.title)}">${esc(work.open)}</a></p>
  </div>
  <img class="flat" src="${cover(p.slug)}" alt="" width="1600" height="1000" loading="lazy" decoding="async">
</article>`;

export const home = (): string => `
<main id="main" class="home">
  <section class="hero" id="top" data-scene="hero">
    <div class="intro">
      <h1>${esc(me.name)}<span>${esc(me.role)}</span></h1>
      <p class="lead">${esc(hero.line)}</p>
      <p class="acts"><a class="btn" href="#work">${esc(hero.cta)}</a><a class="txt" href="${mail}">${esc(me.email)}</a></p>
      <p class="free">${esc(me.availability)}</p>
    </div>
    <p class="plate idea">${esc(hero.idea)}</p>
  </section>

  <section class="work" id="work" data-scene="work" aria-labelledby="h-work">
    <div class="opening"><div class="plate card index">
      <h2 id="h-work">${esc(work.heading)}</h2>
      <ul>${list(featured, (p) => `<li><img src="/data/thumb-${esc(p.slug)}.webp" alt="" width="152" height="96" loading="lazy" decoding="async"><a href="/work/${esc(p.slug)}" data-open="${esc(p.slug)}">${esc(p.title)}</a><span>${esc(credit(p))}</span><p>${esc(p.summary)}</p></li>`)}</ul>
    </div></div>
    ${list(featured, projectCard)}
  </section>

  <section class="noon" id="services" data-scene="noon" aria-labelledby="h-noon"><div class="hold">
    <div class="say"><h2 id="h-noon">${esc(noon.heading)}</h2><p class="lead">${esc(noon.text)}</p></div>
    <div class="offer"><dl>${list(noon.services, (s) => `<div><dt>${esc(s.name)}</dt><dd>${esc(s.text)}</dd></div>`)}</dl></div>
  </div></section>

  <section class="stack" id="stack" data-scene="stack" aria-labelledby="h-stack"><div class="hold">
    <div class="plate card"><h2 id="h-stack">${esc(stack.heading)}</h2><p class="live">${esc(stack.text)}</p>
      <p class="used" data-used aria-live="polite"></p>
      <details><summary>${esc(ui.table)}</summary><table><caption class="vh">${esc(stack.heading)}</caption><thead><tr>${list(ui.columns, (c) => `<th scope="col">${esc(c)}</th>`)}</tr></thead>
      <tbody>${list(tally, (t) => `<tr><th scope="row">${esc(t.name)}</th><td>${t.used.length}</td><td>${esc(t.used.map((p) => p.title).join(', '))}</td></tr>`)}</tbody></table></details>
    </div>
    <ul class="rods" aria-label="${esc(ui.technologies)}">${list(tally, (t, i) => `<li><button type="button" data-rod="${i}" aria-pressed="false">${esc(t.name)}<span class="vh">, ${esc(ui.projectCount(t.used.length))}</span></button></li>`)}</ul>
    <div class="counts" aria-hidden="true">${list(tally, (t) => `<span>${t.used.length}</span>`)}</div>
  </div></section>

  <section class="about" id="about" data-scene="about" aria-labelledby="h-about"><div class="hold">
    <div class="plate card"><h2 id="h-about">${esc(about.heading)}</h2><p>${esc(about.bio)}</p>
      ${about.timeline.length ? `<ol>${list(about.timeline, (t, i) => `<li data-year="${i}"><b>${esc(t.year)}</b> ${esc(t.text)}</li>`)}</ol>` : ''}</div>
    <div class="years" aria-hidden="true">${list(about.timeline, (t, i) => `<span class="plate" data-mark="${i}">${esc(t.year)}</span>`)}</div>
  </div></section>

  <section class="archive" id="archive" data-scene="archive" aria-labelledby="h-archive"><div class="hold">
    <div class="plate card head"><h2 id="h-archive">${esc(archive.heading)}</h2><p class="live">${esc(archive.text)}</p>
      <div class="filters" role="group" aria-label="${esc(ui.filter)}"><button type="button" data-kind="" aria-pressed="true">${esc(archive.all)}</button>${list(kinds, (k) => `<button type="button" data-kind="${esc(k)}" aria-pressed="false">${esc(k)}</button>`)}</div></div>
    <ul class="objects" aria-label="${esc(ui.allProjects)}">${list(projects, (p, i) => `<li data-kind="${esc(p.kind)}"><button type="button" data-object="${i}" aria-pressed="false">${esc(p.title)}</button><div class="info"><p class="meta">${esc(credit(p))}${p.client ? `. ${esc(p.kind)}` : ''}</p><p>${esc(p.summary)}</p>${p.study ? `<p><a class="txt" href="/work/${esc(p.slug)}" data-open="${esc(p.slug)}">${esc(work.open)}<span class="vh">: ${esc(p.title)}</span></a></p>` : `<p class="meta">${esc(ui.noStudy)}</p>`}</div></li>`)}</ul>
    <div class="plate card detail" data-detail aria-live="polite"></div>
    <p class="plate turn"><label for="turn">${esc(ui.turn)}</label><input id="turn" type="range" min="-90" max="90" step="1" value="0"></p>
  </div></section>

  <section class="contact" id="contact" data-scene="contact" aria-labelledby="h-contact"><div class="hold">
    <div class="plate card"><h2 id="h-contact">${esc(contact.heading)}</h2><p>${esc(contact.text)}</p>
      <p class="mail"><a href="${mail}">${esc(me.email)}</a><button type="button" class="btn small" data-copy="${esc(me.email)}">${esc(ui.copy)}</button></p>
      <p class="meta"><span data-local>${esc(me.city)}</span><br>${esc(me.availability)}</p>
      <ul class="social">${list(me.socials, (s) => `<li><a class="txt" href="${esc(s.href)}">${esc(s.label)}</a></li>`)}</ul></div>
    <form class="plate card word" data-word autocomplete="off"><h3><label for="word">${esc(contact.wordHeading)}</label></h3><p id="word-help">${esc(contact.wordText)}</p>
      <div class="row"><input id="word" name="w" type="text" maxlength="${MAX_WORD}" aria-describedby="word-help" autocapitalize="characters" spellcheck="false" enterkeyhint="go"><button class="btn" type="submit">${esc(ui.build)}</button></div>
      <div class="row after" data-after hidden><button type="button" class="btn small" data-share>${esc(ui.share)}</button><button type="button" class="btn small" data-save>${esc(ui.save)}</button><button type="button" class="btn small" data-again>${esc(ui.again)}</button></div>
      <p class="said" data-said role="status"></p></form>
  </div></section>
</main>
${foot()}`;

export const sunControl = (): string => `
<aside aria-label="${esc(ui.controls)}">
<div class="plate sun" data-sunbox hidden><label for="sun">${esc(ui.sun)}</label><input id="sun" type="range" min="-30" max="30" step="0.5" value="0" aria-valuetext="${esc(ui.atPlace)}"></div>
<button type="button" class="plate sound" data-sound aria-pressed="false">${esc(ui.sound)} <span data-sound-state>${esc(ui.off)}</span></button>
<p class="vh" role="status" data-announce></p>
</aside>`;

const foot = () => `<footer class="foot"><p>${esc(me.name)}, ${esc(me.role)}. ${esc(me.city)}.</p><p>${esc(footer.sample)}</p></footer>`;

export const study = (p: Study): string => {
  const s = p.study, i = featured.indexOf(p), next = featured[(i + 1) % featured.length]!, [first, ...more] = s.gallery;
  return `
<main id="main" class="case">
  <img class="cover" src="${cover(p.slug)}" alt="${esc(ui.study.cover(p.title))}" width="1600" height="1000" fetchpriority="high">
  <article>
    <header><h1>${esc(p.title)}</h1><p class="lead">${esc(p.summary)}</p></header>
    <dl class="facts">${p.client ? fact(ui.study.client, p.client) + fact(ui.study.year, p.year) : fact(ui.study.type, credit(p))}${fact(ui.study.role, s.role)}${fact(ui.study.stack, p.stack.join(', '))}</dl>
    <section class="prose"><h2>${esc(ui.study.problem)}</h2><div><p>${esc(s.problem)}</p></div></section>
    ${first ? shot(p, first, true) : ''}
    <section class="prose"><h2>${esc(ui.study.approach)}</h2><div>${list(s.approach, (t) => `<p>${esc(t)}</p>`)}</div></section>
    ${more.length > 1 ? `<div class="pair">${list(more, (g) => shot(p, g))}</div>` : list(more, (g) => shot(p, g, true))}
    ${s.outcome ? `<section class="prose"><h2>${esc(ui.study.outcome)}</h2><div><p>${esc(s.outcome)}</p></div></section>` : ''}
    ${s.metrics?.length ? `<dl class="metrics">${list(s.metrics, (m) => fact(m.label, m.value))}</dl>` : ''}
  </article>
  <aside class="onward"><div><h2>${esc(ui.study.ask)}</h2><p>${esc(ui.study.write)} <a class="txt" href="${mail}">${esc(me.email)}</a>. ${esc(me.availability)}.</p><p><a class="txt" href="/#work" data-back>${esc(ui.study.back)}</a></p></div>
  <a class="next" href="/work/${esc(next.slug)}" data-open="${esc(next.slug)}"><img src="${cover(next.slug)}" alt="" width="1600" height="1000" loading="lazy" decoding="async"><span>${esc(ui.study.next)}: ${esc(next.title)}</span></a></aside>
</main>
${foot()}`;
};

export const missing = (): string => `<main id="main" class="case lost"><article><header><h1>${esc(ui.missing.heading)}</h1><p class="lead">${esc(ui.missing.text)} <a class="txt" href="/">${esc(ui.missing.link)}</a>.</p></header></article></main>${foot()}`;

export interface Page { path: string; title: string; description: string; body: string; image: string }
export const pageFor = (path: string): Page | null => {
  const p = path.replace(/\/+$/, '').replace(/\/index\.html$/, '') || '/';
  if (p === '/') return { path: '/', title: `${me.name}, ${me.role} in ${me.city}`, description: seo.description, body: home(), image: '/data/og.jpg' };
  const s = featured.find((q) => p === `/work/${q.slug}`);
  return s ? { path: `/work/${s.slug}`, title: `${s.title}${s.client ? ` for ${s.client}` : ''}. ${me.name}`, description: s.summary, body: study(s), image: cover(s.slug) } : null;
};
export const head = (p: Page): string => `<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.description)}">
<link rel="canonical" href="${esc(seo.url + p.path)}">
<meta property="og:type" content="website"><meta property="og:title" content="${esc(p.title)}"><meta property="og:description" content="${esc(p.description)}"><meta property="og:url" content="${esc(seo.url + p.path)}"><meta property="og:image" content="${esc(seo.url + p.image)}"><meta name="twitter:card" content="summary_large_image">
${p.path === '/' ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Person', name: me.name, jobTitle: me.role, email: me.email, url: seo.url, address: { '@type': 'PostalAddress', addressLocality: me.city } }).replace(/</g, '\\u003c')}</script>` : ''}`;
