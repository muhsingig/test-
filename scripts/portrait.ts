/** The pierced screen as a grid of hole sizes. A real /public/portrait.jpg wins; until there is one, it shows the owner's initial. */
import { existsSync } from 'node:fs';
import sharp from 'sharp';
import { fit, inside, text, type GlyphSet } from '../src/solver/shapes';
export const COLS = 60, ROWS = 75;
const LETTER = 0.96, GROUND = 0.16, FINE = 4;

/** 0..255 light per cell, row by row from the top. */
const initial = (name: string, set: GlyphSet): Uint8Array => {
  const at = fit(text(name[0]!.toUpperCase(), set).regions, { x0: 6, x1: COLS - 6, y0: 12, y1: ROWS - 12 }), o = new Uint8Array(COLS * ROWS);
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
    let n = 0;
    for (let k = 0; k < FINE * FINE; k++) { const x = i + ((k % FINE) + 0.5) / FINE, y = ROWS - j - (Math.floor(k / FINE) + 0.5) / FINE; if (at.some((r) => inside(r.o, x, y) && !r.h.some((h) => inside(h, x, y)))) n++; }
    o[j * COLS + i] = Math.round(255 * (GROUND + (LETTER - GROUND) * (n / FINE ** 2)));
  }
  return o;
};
export const portraitGrid = async (name: string, set: GlyphSet): Promise<Uint8Array> => {
  if (existsSync('public/portrait.jpg')) return new Uint8Array(await sharp('public/portrait.jpg').rotate().resize(COLS, ROWS, { fit: 'cover', position: 'top' }).grayscale().normalise().raw().toBuffer());
  return initial(name, set);
};
