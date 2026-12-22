# GNOMON portfolio

- `npm run dev` site on :5173, `/lab` is the solver bench
- `npm run gen` solve fixed sculptures and stills into `public/data` (runs before dev/build); `npm run glyphs` rebuilds letter outlines in `src/generated`; `npm run art` redraws covers and galleries (minutes)
- `npm run check` types + lint + unit; `npm run e2e` browser tests (needs a build); `npm run shots` screenshots

Conventions
- All copy and project data live in `src/content/site.ts`. Nothing user-visible is hard-coded elsewhere.
- World units are metres, y up. A light `dir` is the direction light *travels*.
- Shadows only ever come from `ShadowMap` rendering real scene geometry. No decals.
- Thresholds in `tests/` are the brief's. Never loosen them.
- Text sits on solid placards or plain page ground, never straight on a moving shadow.
