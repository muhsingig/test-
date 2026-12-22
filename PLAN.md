# GNOMON: plan

A portfolio that is a sundial. The plaza is a ring; the camera stands inside it and looks outward; each
section sits at the hour its shadow points to. Scroll is time.

## Decisions

| # | Decision | Why |
|---|---|---|
| 1 | Shards are cells of the *vector* target (Voronoi cell ∩ glyph outline), placed on random planes along the light ray, extruded along the ray | Shadow outline is the exact glyph outline, not a pixel grid. IoU is limited only by rasterisation |
| 2 | Two-image sculptures: two shard sets in one cloud. Set A solves light 1 and every plate in it *contains* light 2's direction, so it is edge-on (invisible) to light 2; and vice versa | Removes the shared-row restriction of the voxel-hull method, so a 4:3 picture and a 7:1 title can share one object, at any angle between the lights |
| 3 | Shadows: one tightly fitted light-space *transmittance* map per sculpture. RGB = product of shard transmittance (opaque 0, glass its colour, multiply blend), A = depth of the nearest opaque blocker (MIN blend). MSAA, mipmaps and a variable-radius disc | Crisp antialiased edges, coloured light and distance-based penumbra from one pass, all from on-screen geometry |
| 4 | Painted glass: each glass shard carries its own fragment of the cover as pigment | Real stained glass. Its light only assembles at the solution angle |
| 5 | Sun azimuth is monotone through the day. Stations are turned around the ring so each gets the sun it needs | "The sun never jumps" |
| 6 | Night torch is a point light; same solver with rays through a point | The torch must behave like a torch |
| 7 | HTML is rendered from `site.ts` by the same pure functions at build time and in the browser | Content exists without JS, for crawlers, and with no WebGL |
| 9 | Hero: three takes were built (backlit, crane, raking light). Backlit won: sun, broken cloud and shadow read in one frame. It took the scale rod from the raking take and the paving from the crane take | The moment has to work in one still |
| 10 | The plaza starts empty; project walls rise out of the ground as the sun leaves the name | Emptiness first, and no set dressing behind the name |
| 11 | The torch word spreads its shards evenly in *shadow shift*, not in metres, with steep plates | A single bar or full stop otherwise stays readable 12 degrees off |
| 12 | The sun's compass bearing swings further through the morning than a real one would | Each sculpture needs its own light; it never jumps or turns back |
| 13 | Each project is seen from its own viewpoint, chosen so the cloud never hangs over its own picture | Review: six identical shots read as one, and shards hid what they cast |
| 14 | Painted glass passes `painting ^ 1.7` | Skylight on the wall pales the picture; denser pigment puts the colour back without touching the light |
| 15 | Smooth scrolling exists only on the plaza and is torn down on case studies | Review: a paused scroller left case studies stuck |
| 16 | A worker starts the graphics driver before the page asks for WebGL | Cuts main-thread blocking during load by about 70% |
| 17 | Late morning keeps the 09:00 shadow density; only noon bleaches | Review: the last two projects washed out |
| 18 | Rods are seen from the side, with name and count at each shadow's tip | From the front they fused into one post and height could not be read |
| 8 | No UI framework | Budget, and the page is mostly static HTML |

## Risks

- Integrated GPUs: fullscreen ground shader with a wide filter. Mitigation: tiers, adaptive DPR.
- Text over a moving scene: contrast. Mitigation: copy sits on solid placards, never on the canvas.
- Low sun stretches shadow maps. Mitigation: map is fitted in light space, so texel density is measured across the ray.

## Checklist

- [x] Solver + tests + /lab
- [x] Hero: three takes, one finished
- [x] Work ×6, case study route
- [x] Noon, Stack, About, Archive
- [x] Night: torch phrase, live word, share link, save image
- [x] Reduced motion, no-WebGL, context loss, keyboard, touch
- [x] Capture 3 viewports, two review rounds
- [x] Types, lint, unit, browser, build, Lighthouse, README

## Measured on the final build (Windows laptop, integrated Radeon, local preview)

| What | Budget | Result |
| --- | --- | --- |
| Lighthouse desktop, home, three runs | 85 / 95 / 95 / 100 | 98 / 100 / 100 / 100 each time |
| Lighthouse desktop, case study | same | 100 / 100 / 100 / 100 |
| Lighthouse mobile, home | none set | 96 / 100 / 100 / 100 |
| LCP, CLS | 2.5 s, 0.05 | 0.3 s desktop, 1.0 s mobile; 0 |
| Frame rate 1440x900 | 60 | 56 mean, every section 56 to 57 |
| Frame rate 375x812, same laptop | 30 on a mid-range Android | 56 mean; no Android phone was available |
| Tests | all | 160 unit, 28 browser |
