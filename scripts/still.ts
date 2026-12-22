/** Printed versions of two scenes, drawn from the same geometry the plaza uses: for browsers without WebGL, and for link previews. */
import { Resvg } from '@resvg/resvg-js';
import { PerspectiveCamera, Vector3 } from 'three';
import sharp from 'sharp';
import { hero } from '../src/scene/hero';
import type { Solved } from '../src/solver/recipes';
import { buildMesh, PAINTED, type Mesh } from '../src/solver/solve';

const TINT = ['#2b63c4', '#e2513f', '#f2b32a', '#2f9d8f', '#e6718a', '#5fb4dc'];
export const SKY_TOP = '#cdd0de';
const png = (svg: string) => new Resvg(svg).render().asPng();

/** The held moment of the hero: sun, shards, and the name they throw. */
export const heroStill = async (s: Solved, w: number, h: number): Promise<Buffer> => {
  const p = 0.45, cam = new PerspectiveCamera(32, w / h, 0.3, 900), look = new Vector3();
  hero.camera(p, false, cam, look); cam.updateProjectionMatrix(); cam.lookAt(look); cam.updateMatrixWorld();
  const d = hero.sun(p, false).dir, v = new Vector3(), at = (x: number, y: number, z: number) => { v.set(x, y, z).project(cam); return `${((v.x * 0.5 + 0.5) * w).toFixed(1)} ${((0.5 - v.y * 0.5) * h).toFixed(1)}`; };
  const each = (m: Mesh, f: (t: [number, number, number][], n: number[], k: number) => void) => { for (let i = 0; i < m.count; i += 3) f([0, 1, 2].map((j) => [m.position[(i + j) * 3]!, m.position[(i + j) * 3 + 1]!, m.position[(i + j) * 3 + 2]!]) as [number, number, number][], [...m.normal.slice(i * 3, i * 3 + 3)], m.shard[i * 4 + 3]!); };
  const solid = buildMesh(s.sets, (m) => m < PAINTED), glass = buildMesh(s.sets, (m) => m >= PAINTED);
  // wound the same way round, or the two sides of a shard would cancel out
  let ground = ''; each(solid, (t) => { const g = t.map(([x, y, z]) => [x - (d[0] * y) / d[1], z - (d[2] * y) / d[1]] as const), a = (g[1]![0] - g[0]![0]) * (g[2]![1] - g[0]![1]) - (g[1]![1] - g[0]![1]) * (g[2]![0] - g[0]![0]); if (Math.abs(a) > 1e-7) ground += `M${(a < 0 ? [...g].reverse() : g).map(([x, z]) => at(x, 0, z)).join('L')}Z`; });
  const faces: { far: number; svg: string }[] = [], tone = ['#4d4a5c', '#6a6575', '#8b8390', '#c9b8ab'];
  const put = (m: Mesh, clear: boolean) => each(m, (t, n, k) => {
    const c = t[0]!, to = [cam.position.x - c[0], cam.position.y - c[1], cam.position.z - c[2]], face = n[0]! * to[0]! + n[1]! * to[1]! + n[2]! * to[2]!; if (!clear && face < 0) return;
    const lit = -(n[0]! * d[0] + n[1]! * d[1] + n[2]! * d[2]), fill = clear ? TINT[Math.floor((k % 1) * 6)]! : tone[lit > 0.35 ? 3 : lit > 0 ? 2 : k % 1 > 0.5 ? 1 : 0]!;
    faces.push({ far: Math.hypot(...(to as [number, number, number])), svg: `<path d="M${t.map((q) => at(...q)).join('L')}Z" fill="${fill}" stroke="${fill}" stroke-width=".4"${clear ? ' opacity=".85"' : ''}/>` });
  });
  put(solid, false); put(glass, true); faces.sort((a, b) => b.far - a.far);
  const horizon = +at(0, 0, -600).split(' ')[1]! / h;
  return png(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${SKY_TOP}"/><stop offset="${(horizon * 0.5).toFixed(3)}" stop-color="#e6d6d6"/><stop offset="${horizon.toFixed(3)}" stop-color="#f6e6d2"/><stop offset="${(horizon + 0.12).toFixed(3)}" stop-color="#f3e5d4"/><stop offset="1" stop-color="#e6d3c5"/></linearGradient><rect width="100%" height="100%" fill="url(#g)"/><path d="${ground}" fill="#646b94"/>${faces.map((f) => f.svg).join('')}</svg>`);
};
/** The portrait as the screen throws it: one spot of light per hole. */
export const portraitStill = (grid: Uint8Array, cols = 60, rows = 75, k = 10): Buffer => {
  let dots = ''; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const r = Math.min(0.56, Math.sqrt((0.86 * grid[j * cols + i]!) / 255 / Math.PI)) * k * 1.06; if (r > 1) dots += `<circle cx="${(i + 0.5) * k}" cy="${(j + 0.5) * k}" r="${r.toFixed(1)}"/>`; }
  return png(`<svg xmlns="http://www.w3.org/2000/svg" width="${cols * k}" height="${rows * k}"><rect width="100%" height="100%" fill="#736e97"/><g fill="#f3c78d">${dots}</g></svg>`);
};
export const save = async (img: Buffer, out: string, q = 80): Promise<void> => { const s = sharp(img); await (out.endsWith('.jpg') ? s.jpeg({ quality: q, mozjpeg: true }) : s.webp({ quality: q })).toFile(out); };
