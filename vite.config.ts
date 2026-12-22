import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

const at = (...p: string[]) => resolve(import.meta.dirname, ...p);
const work = at('public/work');
const covers = existsSync(work) ? readdirSync(work).filter((s) => existsSync(resolve(work, s, 'cover.jpg'))) : [];
(globalThis as Record<string, unknown>).__COVERS__ = covers;

/** Puts the real HTML of every route into the page, in dev and in the build. */
const prerender = (): Plugin => {
  let build = false;
  const fill = (html: string, p: { body: string } | null, t: typeof import('./src/ui/templates'), page: import('./src/ui/templates').Page) =>
    html.replace('<!--head-->', () => t.head(page)).replace('<!--app-->', () => `${t.header()}<div id="app">${p?.body ?? t.missing()}</div>${t.sunControl()}`);
  return {
    name: 'prerender',
    configResolved(c) { build = c.command === 'build'; },
    transformIndexHtml: {
      order: 'pre',
      async handler(html, ctx) {
        if (build || !html.includes('<!--app-->')) return html;
        const t = (await ctx.server!.ssrLoadModule('/src/ui/templates.ts')) as typeof import('./src/ui/templates');
        const p = t.pageFor(new URL(ctx.originalUrl ?? '/', 'http://x').pathname);
        return fill(html, p, t, p ?? t.pageFor('/')!);
      },
    },
    // the preview answers like a plain static host: real files, then 404.html
    configurePreviewServer(server) {
      return () => {
        server.middlewares.use((q, res) => {
          const path = new URL(q.url ?? '/', 'http://x').pathname.replace(/(\/index)?\.html$|\/+$/, ''), safe = /^[\w/-]*$/.test(path), hit = safe ? [at('dist', `.${path}.html`), at('dist', `.${path}/index.html`)].find((f) => existsSync(f)) : undefined;
          res.statusCode = hit ? 200 : 404; res.setHeader('content-type', 'text/html; charset=utf-8'); res.end(readFileSync(hit ?? at('dist/404.html')));
        });
      };
    },
    async closeBundle() {
      if (!build || !existsSync(at('dist/index.html'))) return;
      const t = await import('./src/ui/templates'), { featured } = await import('./src/ui/data'), { seo } = await import('./src/content/site');
      const shell = readFileSync(at('dist/index.html'), 'utf8'), paths = ['/', ...featured.map((p) => `/work/${p.slug}`)];
      for (const path of paths) {
        const p = t.pageFor(path)!, dir = at('dist', `.${path}`);
        mkdirSync(dir, { recursive: true }); const html = fill(shell, p, t, p); writeFileSync(resolve(dir, 'index.html'), html);
        if (path !== '/') writeFileSync(`${dir}.html`, html); // hosts differ on which file answers an address without a slash
      }
      const home = t.pageFor('/')!;
      writeFileSync(at('dist/404.html'), fill(shell, null, t, { ...home, title: `Not found. ${home.title}` }).replace('</title>', '</title><meta name="robots" content="noindex">'));
      writeFileSync(at('dist/sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map((p) => `<url><loc>${seo.url}${p}</loc></url>`).join('')}</urlset>`);
      writeFileSync(at('dist/robots.txt'), `User-agent: *\nAllow: /\nDisallow: /lab/\nSitemap: ${seo.url}/sitemap.xml\n`);
    },
  };
};

export default defineConfig(({ isPreview }) => ({
  appType: isPreview ? 'mpa' : 'spa',
  cacheDir: '.vite',
  define: { __COVERS__: JSON.stringify(covers) },
  plugins: [prerender()],
  build: { target: 'es2022', rollupOptions: { input: { main: at('index.html'), lab: at('lab/index.html') } } },
  worker: { format: 'es' },
}));
