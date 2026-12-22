import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { me } from '../src/content/site';
import { hero } from '../src/scene/hero';
import { fixed } from '../src/scene/spec';
import { decode, encode } from '../src/solver/codec';
import type { GlyphSet } from '../src/solver/shapes';
import { BROKEN, score, SOLVED, WAYS } from './helpers';

const set = JSON.parse(readFileSync('src/generated/glyphs-build.json', 'utf8')) as GlyphSet;
describe.each(Object.entries(fixed(set)))('%s', (id, make) => {
  const s = make();
  it.each(s.solutions.map((q) => [q.label, q] as const))('casts "%s" from its angle and nothing readable 12 degrees off', (_l, q) => {
    expect(score(s, q)).toBeGreaterThanOrEqual(SOLVED);
    for (const [a, e] of WAYS) expect(score(s, q, a, e, 48), `${id} at ${a}, ${e}`).toBeLessThanOrEqual(BROKEN);
  });
  it('survives being written to disk and read back', () => {
    const back = { ...s, sets: decode(encode(s.sets).slice().buffer) };
    for (const q of s.solutions) expect(score(back, q)).toBeGreaterThanOrEqual(SOLVED);
  });
});
describe('another name', () => {
  it.each(['Ada Lovelace', 'Zoë Brûlé', 'Jo', 'Bartholomew Featherstone', "Siân O'Neill-Park"])('%s solves without touching anything else', (n) => {
    expect(n).not.toBe(me.name);
    for (const tall of [false, true]) { const s = hero.solve(n, tall, set); expect(score(s, s.solutions[0]!)).toBeGreaterThanOrEqual(SOLVED); }
  });
});
