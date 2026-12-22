import { cross, norm, rotate, type V3 } from '../src/solver/math';
import type { Solution, Solved } from '../src/solver/recipes';
import { bitmap, fillRegions, fillShadow, iou, iouAligned } from '../src/solver/score';
import { bounds } from '../src/solver/shapes';
import { buildMesh, PAINTED, type Light } from '../src/solver/solve';

/** The brief's thresholds. Never loosen them. */
export const SOLVED = 0.95, BROKEN = 0.5, AWAY = 12, LIVE_MS = 500;
/** Four ways to be 12 degrees wrong. */
export const WAYS = [[AWAY, 0], [-AWAY, 0], [0, AWAY], [0, -AWAY]] as const;

/** Turn a light about the sculpture: az sideways, el up or down. */
export const turned = (l: Light, az: number, el: number): Light => {
  const t: V3 = [0, 2.7, 5.6], v: V3 = 'dir' in l ? l.dir : (l.pos.map((x, i) => x - t[i]!) as unknown as V3);
  let d = rotate(v, [0, 1, 0], -az); d = rotate(d, norm(cross(d, [0, 1, 0])), el);
  return 'dir' in l ? { dir: d } : { pos: [d[0] + t[0], d[1] + t[1], d[2] + t[2]] };
};
/** Intersection over union of the shadow and its target. Off the solution it is the best over every shift, so sliding away earns nothing. */
export const score = (s: Solved, q: Solution, az = 0, el = 0, rows = 90): number => {
  const b = bounds(q.target), pad = (b.y1 - b.y0) * 0.3, B = { x0: b.x0 - pad, x1: b.x1 + pad, y0: b.y0 - pad, y1: b.y1 + pad }, res = rows / (b.y1 - b.y0);
  const want = fillRegions(bitmap(B, res), q.target), got = fillShadow(bitmap(B, res), buildMesh(s.sets, (m) => m < PAINTED), turned(q.light, az, el), q.rec);
  return az || el ? iouAligned(want, got) : iou(want, got);
};
