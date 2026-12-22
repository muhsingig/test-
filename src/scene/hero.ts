/**
 * The hero, backlit. The sun is ahead of us, low; the cloud hangs between it and the camera, so its shadow streams
 * down the plaza towards the viewer. p runs 0..1 through the section.
 */
import type { Vector3, PerspectiveCamera } from 'three';
import type { Solved } from '../solver/recipes';
import { dot, sunDir } from '../solver/math';
import { map, text, type GlyphSet } from '../solver/shapes';
import { ALUMINIUM, PLASTER, solve, TINTED, type Receiver, type ShardSet } from '../solver/solve';

export interface HeroTake {
  solve(name: string, portrait: boolean, set: GlyphSet): Solved;
  /** Direction light travels, and the hour, at p. The solution must be held for a good stretch in the middle. */
  sun(p: number, portrait: boolean): { dir: readonly [number, number, number]; hour: number };
  /** Tangent of the sun's half-angle: how soft its shadows are. */
  softness: number;
  camera(p: number, portrait: boolean, cam: PerspectiveCamera, look: Vector3): void;
  /** Local azimuth the light travels around, for unwrapping. */
  centreAz?: number;
  /** p at scroll zero: inside the hold, so the name stands before anyone scrolls. */
  startsAt?: number;
  /** Which way the hero faces on the ring, given the azimuth the sun must have when the work begins. */
  facing?(next: number): number;
}
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const ease = (a: number, b: number, t: number) => { const x = clamp((t - a) / (b - a)); return x * x * x * (x * (6 * x - 15) + 10); };
/** -1 before the name arrives, 0 while it holds (.3 to .62), +1 once it has gone. */
export const swing = (p: number): number => ease(0.62, 1, p) - (1 - ease(0, 0.3, p));

/** Everything that differs between the two compositions, in metres and degrees. */
interface Layout {
  /** Sun at the solution. */
  az: number; el: number;
  width: number;
  /** Letters are stretched along the ground, like road lettering, because we read them from low down. */
  tall: number;
  /** How much wider the far edge of the word is than the near one: undoes part of the perspective, so the outer letters stand up. */
  fan: number;
  leading: number;
  /** Metres from the word back up the light to the middle of the cloud. */
  away: number;
  /** The cloud is a broken ring lying along the light: its reach in the middle, and at the tips. */
  ring: number; tip: number;
  cell: number;
}
const WIDE: Layout = { az: 195, el: 21, width: 32, tall: 2.9, fan: 0.12, leading: 1.2, away: 34, ring: 16.5, tip: 6.5, cell: 0.6 };
const TALL: Layout = { az: 187, el: 21, width: 13.5, tall: 3, fan: 0.26, leading: 1.16, away: 33, ring: 13.5, tip: 5, cell: 0.55 };

export const hero: HeroTake = {
  softness: 0.0017,
  centreAz: WIDE.az - 360,
  startsAt: 0.36,
  // the sun leaves the name just short of where the first project needs it
  facing: (next) => next - (WIDE.az - 360) - 20 - 8,
  solve: (name, portrait, set) => {
    const o = portrait ? TALL : WIDE, dir = sunDir(o.az, o.el), half = o.width / 2, sets: ShardSet[] = [], light = { dir };
    const rec: Receiver = { origin: [0, 0, 0], u: [1, 0, 0], v: [0, 0, -o.tall] };
    const lines = (portrait ? name.split(' ') : [name]).map((l) => text(l, set, 0.02)), k = o.width / Math.max(...lines.map((l) => l.width));
    const target = lines.map((l, i) => map(l.regions, (x, y) => { const v = y - i * o.leading + ((lines.length - 1) * o.leading - 1) / 2; return [(x - l.width / 2) * k * (1 + (o.fan * v) / (1 + (lines.length - 1) * o.leading)), v * k]; }));
    // Depth is along the ray, so the form is free and the shadow is not. Heavy slabs hang on the near side, splinters trail round the far one.
    const depth = (near: number) => (x: number, y: number, r: () => number) => {
      const t = Math.min(1, Math.abs(x) / half), reach = o.tip + (o.ring - o.tip) * Math.sqrt(1 - t * t), side = r() < near ? -1 : 1;
      return o.away + dot(dir, [x, 0, -y * o.tall]) + side * reach * (0.42 + 0.76 * r());
    };
    const layer = (cell: number, near: number, seed: number, keep = 1, glass = false) => {
      const s = solve({ light, rec, regions: target.flat(), cell, depth: depth(near), tilt: 0.85, thick: glass ? () => 0 : (r) => 0.06 + 0.4 * r() * r(), material: glass ? () => TINTED : (r) => (r() < 0.3 ? ALUMINIUM : PLASTER), seed });
      if (keep < 1) s.plates = s.plates.filter((q) => (q.k * 97) % 1 < keep);
      sets.push(s);
    };
    layer(o.cell, 0.5, 7);
    // more shards stand in the shade of the first ones: they add nothing to the name, and break it up faster when the sun moves
    layer(o.cell * 2.1, 0.7, 21, 0.38);
    layer(o.cell * 0.75, 0.4, 35, 0.5);
    // glass hides inside the letters: its colour falls on the stone only while the name is broken
    layer(o.cell * 1.3, 0.55, 8, 0.3, true);
    return { sets, solutions: [{ light, rec, target: target.flat(), label: name }] };
  },
  sun: (p, portrait) => {
    const o = portrait ? TALL : WIDE, s = swing(p);
    return { dir: sunDir(o.az + s * (s < 0 ? 15 : 20), o.el + s * (s < 0 ? 4 : 8)), hour: 6.6 + p * 0.9 };
  },
  camera: (p, portrait, cam, look) => {
    const e = ease(-0.3, 1.3, p), tip = 1 - ease(-0.1, 0.4, p);
    if (portrait) { cam.fov = 60; cam.position.set(0, 14 - tip * 6 + e * 2, 29); look.set(0.4, 8.2 + tip * 1.5, -20); return; }
    cam.fov = 50; cam.position.set(-1.5 + e * 3, 10.5 - tip * 5 + e * 2, 24.5); look.set(1.5 - e, 1 + tip * 6, -20);
  },
};
