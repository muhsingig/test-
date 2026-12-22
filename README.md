# GNOMON

A portfolio for a freelance developer. The page is a plaza under a moving sun: scrolling carries the light from first light to night, and shard sculptures throw shadows that turn into a name, project titles and pictures, a portrait, and finally whatever word the visitor types. Every shadow is cast by the geometry on screen.

## Start

```
npm install
npm run dev        # http://localhost:5173, solver bench at /lab/
npm run build      # finished site in dist/
npm run preview    # serve dist/ at http://localhost:4173
```

Node 20 or newer. The folder that holds the project must not have a `#` in its path: Vite cannot build from one.

## Edit the content

Everything a visitor reads is in one file: [`src/content/site.ts`](src/content/site.ts). Name, role, email, city, availability, social links, services, timeline, the twelve projects, and every button label.

- **Name.** Change `me.name` and build. The hero sculptures are solved again for the new name. Around 16 letters is comfortable.
- **Project titles.** The six featured projects cast their titles, so one word of up to 10 letters works best.
- **Letters.** A to Z, accented Latin letters, digits and `. ! ? & ' + -` can be cast. Anything else stops the build with a message naming the character.
- **A project becomes a case study** when it has a `study` block. The layout expects six of them.
- **The technology chart** counts the `stack` lists, so spell each technology the same way every time.
- **Symbols.** Each project picks one: tide, orbit, leaf, plumb, fan, pot, compass, flag, turbine, moon, ship, quill. They are drawn in `src/solver/symbols.ts`.
- **Before launch:** set `seo.url` to the real address, replace the placeholder email and the `#` social links. The projects are concepts and are labelled that way. For real work, fill in `client`, `year`, `role`, `outcome` and `metrics`, then change `footer.sample`.

The build fails if any sculpture's shadow scores under 0.95 against its target, so a bad shadow cannot ship.

## Add your own pictures

| Put this file | And it replaces |
|---|---|
| `public/work/<slug>/cover.jpg` | The project's cover, on the case study and in the coloured glass. 1600×1000, bold shapes and light colours work best: the picture is projected as light |
| `public/portrait.jpg` | The initial in the pierced screen in About. A face, evenly lit, plain background, 4:5 |

Gallery pictures are `public/art/<slug>/g1.webp` to `g3.webp`, 1600×1000. Each project's `gallery` in `site.ts` lists the ones it uses.

The drawings that ship with the template are made in code by `npm run art`. It takes several minutes and is not part of the build.

## Deploy

The live site is https://muhsin-gnomon.vercel.app. Every push to `main` on GitHub rebuilds it on Vercel.

`dist/` is a plain static site, so any other static host works too.

- Build command `npm run build`, output folder `dist`.
- Every route has a real HTML file (`work/tidemark.html` and `work/tidemark/index.html`), so no rewrite rules are needed.
- `404.html` is the not-found page.
- Serve `/assets/*` with a long cache lifetime; the file names are hashed.
- The site expects to live at the root of a domain.

## Checks

```
npm run check      # types, lint, unit tests
npm run build && npm run e2e
npm run shots      # screenshots of any moment of the day, see scripts/shots.mjs
npm run lighthouse -- work/orrery desktop   # needs `npm run preview` running
```

- **Unit tests** score every fixed sculpture and every castable character on the processor: at least 0.95 at the solution, at most 0.5 when the light is 12 degrees off in any of four directions.
- **Browser tests** score the same sculptures as the graphics card draws them, through the site's own shadow code, then act as a visitor: routes, back and forward, keyboard, touch, shared links, reduced motion, no WebGL, a lost context, no script, and accessibility.
- They need Google Chrome and a real graphics card. Run them on a quiet machine.

## How it works

1. **Solver** (`src/solver`). A target outline is cut into jittered cells. Each cell is pushed to its own depth along the light and tilted, so from the light's position the cells rejoin into the exact outline, and from anywhere else they do not.
2. **Two pictures in one sculpture.** Shards for the title stand edge-on to the cover's light, and the other way round, so each set disappears while the other is read.
3. **Shadows** (`src/gl/shadow-map.ts`). One fitted map per sculpture stores how much light of each colour gets through, and how far away the nearest blocker is, which sets how soft the edge is.
4. **Glass.** Each shard is painted with its own fragment of the cover. The picture only exists where the light puts the fragments back together.
5. **The day** (`src/scene`). Scroll position runs a camera and sun track through the sections. The page is ordinary HTML on top, rendered at build time, and complete without the plaza.
6. **The visitor's word** is solved by the same code in a web worker.

Quality adapts by itself: shadow samples go first, then resolution. `?tier=0`, `1` or `2` fixes it for testing.
