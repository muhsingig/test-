import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { liveWord } from '../src/scene/spec-word';
import { bitmap, fillRegions, fillShadow, iou, iouAligned } from '../src/solver/score';
import { bounds, type GlyphSet } from '../src/solver/shapes';
import { buildMesh, PAINTED } from '../src/solver/solve';
import { castable, cleanWord, linkForWord, MAX_WORD, wordFromUrl } from '../src/ui/word';
import { BROKEN, LIVE_MS, score, SOLVED, turned, WAYS } from './helpers';

const set = JSON.parse(readFileSync('src/generated/glyphs-live.json', 'utf8')) as GlyphSet, every = Object.keys(set.glyphs).filter((c) => c.trim());
describe('live words', () => {
  it.each(['HELLO', 'I', 'WWWWWWWWWWWW', '&&&&&&&&&&&&', 'HELLO WORLD!', 'ÅNGSTRÖM', '2027', 'A B C D E F', '-', '.', 'L', 'II', '1'])('%s: right from its angle, broken 12 degrees away', (w) => {
    for (const tall of [false, true]) {
      const s = liveWord(w, tall, set); expect(score(s, s.solutions[0]!)).toBeGreaterThanOrEqual(SOLVED);
      for (const [a, e] of WAYS) expect(score(s, s.solutions[0]!, a, e, 48), `${w} at ${a}, ${e}`).toBeLessThanOrEqual(BROKEN);
    }
  });
  it.each(every)('the character %s casts, and breaks', (c) => {
    for (const tall of [false, true]) { const s = liveWord(c, tall, set), q = s.solutions[0]!; expect(score(s, q, 0, 0, 60)).toBeGreaterThanOrEqual(SOLVED); for (const [a, e] of WAYS) expect(score(s, q, a, e, 40), `${c} at ${a}, ${e}`).toBeLessThanOrEqual(BROKEN); }
  });
  it('casts random words of every length', () => {
    let q = 7; const r = () => (q = (q * 48271) % 2147483647) / 2147483647;
    for (let n = 0; n < 60; n++) { const w = Array.from({ length: 1 + (n % MAX_WORD) }, () => every[Math.floor(r() * every.length)]!).join(''), s = liveWord(w, n % 2 === 0, set); expect(score(s, s.solutions[0]!, 0, 0, 40), w).toBeGreaterThanOrEqual(SOLVED); expect(score(s, s.solutions[0]!, ...WAYS[n % 4]!, 24), w).toBeLessThanOrEqual(BROKEN); }
  });
  it('solves 12 characters in time', () => {
    liveWord('WARM UP', false, set); const ms: number[] = [];
    for (const w of ['WWWWWWWWWWWW', '&&&&&&&&&&&&', '888888888888', 'ÅÄÖÅÄÖÅÄÖÅÄÖ']) { const t = performance.now(); liveWord(w, false, set); ms.push(performance.now() - t); }
    console.log(`12 characters: ${ms.map((m) => m.toFixed(0)).join(', ')} ms`); expect(Math.max(...ms)).toBeLessThan(LIVE_MS);
  });
});
it('the fast shifted score is the plain score', () => {
  const s = liveWord('R&D', false, set), q = s.solutions[0]!, b = bounds(q.target), B = { x0: b.x0 - 1, x1: b.x1 + 1, y0: b.y0 - 1, y1: b.y1 + 1 }, T = fillRegions(bitmap(B, 8), q.target), S = fillShadow(bitmap(B, 8), buildMesh(s.sets, (m) => m < PAINTED), turned(q.light, 12, 0), q.rec);
  let best = 0; for (let y = -T.h >> 1; y <= T.h >> 1; y++) for (let x = -T.w >> 1; x <= T.w >> 1; x++) best = Math.max(best, iou(T, S, x, y));
  const fast = iouAligned(T, S); expect(fast).toBeLessThanOrEqual(best + 1e-12); expect(fast).toBeGreaterThan(best - 0.02);
});
describe('untrusted input', () => {
  it.each([
    ['hello', 'HELLO'], ['<script>alert(1)</script>', 'SCRIPTALERT1'], ['"><img src=x onerror=alert(1)>', 'IMG SRCX ONE'], ['a'.repeat(5000), 'A'.repeat(12)], ['  two   words ', 'TWO WORDS '],
    ['naïve', 'NAÏVE'], ['cafe\u0301', 'CAFÉ'], ['straße', 'STRASSE'], ['👋🏽 hi', 'HI'], ['\u202Eabc\u0000\n', 'ABC'], ['don’t', "DON'T"], ['日本', ''], ['', ''],
  ])('%j becomes %j', (a, b) => { expect(cleanWord(a)).toBe(b); });
  it('ignores anything that is not text', () => { for (const x of [null, undefined, 4, {}, ['A']]) expect(cleanWord(x)).toBe(''); });
  it('never lets through a character it cannot cast', () => { for (let c = 0; c < 0x3000; c++) for (const o of cleanWord(String.fromCodePoint(c))) if (o !== ' ') expect(set.glyphs[o], `U+${c.toString(16)}`).toBeTruthy(); });
  it('reads and writes links', () => {
    expect(wordFromUrl('?w=%3Cb%3Ehi')).toBe('BHI'); expect(wordFromUrl('?w=%E0%A4%A')).toMatch(/^[^<>]*$/); expect(wordFromUrl('')).toBe('');
    const u = new URL(linkForWord('https://example.com', "R&D 'IT' +1")); expect(wordFromUrl(u.search)).toBe("R&D 'IT' +1"); expect(castable('   ')).toBe(false);
  });
});
