/** Where the night torch stands and where the word lands. Kept apart so the worker stays small. */
import { torchWord, type Solved } from '../solver/recipes';
import type { GlyphSet } from '../solver/shapes';
export const TORCH = [0, 0.9, 12.5] as const;
export const wordBox = (portrait: boolean) => (portrait ? { x0: -2.9, x1: 2.9, y0: 2.9, y1: 5.7 } : { x0: -5.4, x1: 5.4, y0: 2.9, y1: 5.9 });
export const TORCH_DEPTH = { near: 2.4, far: 9.6 };
/** Half-width of the torch's penumbra per metre: small, or twelve letters on a phone would blur into each other. */
export const TORCH_SOFT = 0.0012;
/** The visitor's word: the same solve in the worker, the lab and the tests. */
export const liveWord = (word: string, portrait: boolean, set: GlyphSet): Solved => {
  let seed = 17; for (const c of word) seed = (Math.imul(seed, 31) + c.codePointAt(0)!) >>> 0;
  return torchWord({ lines: [word], box: wordBox(portrait), torch: [...TORCH], ...TORCH_DEPTH, cell: portrait ? 0.115 : 0.17, seed }, set);
};
