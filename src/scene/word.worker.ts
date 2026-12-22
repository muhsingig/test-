/** Solves the visitor's word off the main thread. */
import glyphs from '../generated/glyphs-live.json';
import { liveWord } from './spec-word';
export interface Ask { id: number; word: string; portrait: boolean }
onmessage = (e: MessageEvent<Ask>) => {
  const t0 = performance.now(), { id, word, portrait } = e.data, s = liveWord(word, portrait, glyphs as never);
  postMessage({ id, sets: s.sets, shards: s.sets.reduce((n, q) => n + q.plates.length, 0), ms: performance.now() - t0 });
};
