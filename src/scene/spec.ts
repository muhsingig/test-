/** Every fixed sculpture on the site, in the local frame of its station: wall at z = 0, visitor on +z. */
import { contact, me, projects } from '../content/site';
import { featured } from '../ui/data';
import { hash } from '../solver/math';
import { projectSculpture, smallObject, torchWord, type Solved } from '../solver/recipes';
import type { GlyphSet } from '../solver/shapes';
import { SYMBOLS } from '../solver/symbols';
import { hero } from './hero';
import { TORCH, TORCH_DEPTH, wordBox } from './spec-word';

/** Sun over project i. `name` throws the title, `cover` the picture. Azimuths are local; stations turn so the sun only ever moves on. */
export const suns = (i: number) => ({ name: { az: -15, el: 27 + i * 1.5 }, cover: { az: 15, el: 28 + i * 1.5 } });
export const CLOUD_Z = 5.6;
export const pieceShape = (i: number) => {
  const { cover } = suns(i), k = Math.PI / 180, x = -0.2, w = 5.6, h = 3.5, cy = 2.5;
  const y = cy + (CLOUD_Z / Math.cos(cover.az * k)) * Math.tan(cover.el * k), fx = x + CLOUD_Z * Math.tan(cover.az * k);
  return { centre: [x, y, CLOUD_Z] as const, frame: { x0: fx - w / 2, x1: fx + w / 2, y0: cy - h / 2, y1: cy + h / 2 }, titleX: x - CLOUD_Z * Math.tan(15 * k) };
};
export { TORCH, TORCH_DEPTH, wordBox } from './spec-word';
export const OBJECT = { z: 3, y: 2.1, size: 0.86, az: 10, el: 3.2 };

export const fixed = (set: GlyphSet): Record<string, () => Solved> => ({
  'name-wide': () => hero.solve(me.name, false, set),
  'name-tall': () => hero.solve(me.name, true, set),
  ...Object.fromEntries(featured.map((p, i) => [`work-${p.slug}`, () => {
    const s = suns(i), g = pieceShape(i);
    return projectSculpture({ title: p.title, symbol: SYMBOLS[p.symbol]!(), cover: s.cover, name: s.name, centre: [...g.centre], frame: g.frame, titleWidth: 6.4, spread: 2.6, seed: hash(p.title + p.symbol) }, set);
  }])),
  ...Object.fromEntries(projects.map((p) => [`object-${p.slug}`, () => smallObject(SYMBOLS[p.symbol]!(), { az: OBJECT.az, el: OBJECT.el, centre: [0, OBJECT.y, OBJECT.z], size: OBJECT.size, spread: 0.52, seed: hash(p.slug) })])),
  'phrase-wide': () => torchWord({ lines: contact.phrase, box: wordBox(false), torch: [...TORCH], ...TORCH_DEPTH, cell: 0.3, seed: 41 }, set),
  'phrase-tall': () => torchWord({ lines: contact.phrase, box: wordBox(true), torch: [...TORCH], ...TORCH_DEPTH, cell: 0.2, seed: 42 }, set),
});
