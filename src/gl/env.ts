import { Color, Vector3 } from 'three';

/** The day. Colours are what the eye should see (sRGB): lit and shaded stone, sky, glow. Light is derived from them. */
interface Key { h: number; zenith: string; horizon: string; glow: string; lit: string; shade: string; fog: number }
const KEYS: Key[] = [
  { h: 5.0, zenith: '#3f4a68', horizon: '#8d8593', glow: '#3a2a2c', lit: '#79747f', shade: '#6a6877', fog: 0.012 },
  { h: 5.7, zenith: '#7488b0', horizon: '#eebfa6', glow: '#a4552c', lit: '#d8b6a4', shade: '#6d6c8c', fog: 0.0075 },
  { h: 7.0, zenith: '#93b2dc', horizon: '#f9e0cc', glow: '#a8704a', lit: '#e6d3c5', shade: '#58638e', fog: 0.006 },
  { h: 9.0, zenith: '#9dbfdc', horizon: '#edf1f3', glow: '#54483a', lit: '#f3f0ea', shade: '#7386a8', fog: 0.0085 },
  { h: 11.35, zenith: '#a6c5de', horizon: '#f2f5f5', glow: '#403a31', lit: '#f7f5ef', shade: '#7083a7', fog: 0.0085 }, // shadows stay dense until the last project; only noon bleaches them
  { h: 12, zenith: '#aecbe2', horizon: '#f6f7f6', glow: '#3a3630', lit: '#faf9f5', shade: '#b6c3d2', fog: 0.0085 },
  { h: 15, zenith: '#9bbcd8', horizon: '#f5e9d7', glow: '#6e4c26', lit: '#f5e5cc', shade: '#868eac', fog: 0.0085 },
  { h: 17.5, zenith: '#8397b8', horizon: '#f5c890', glow: '#a5561c', lit: '#f3c78d', shade: '#736e97', fog: 0.0095 },
  { h: 18.6, zenith: '#55658f', horizon: '#ec9f6d', glow: '#a8431a', lit: '#e8a675', shade: '#58557f', fog: 0.011 },
  { h: 19.3, zenith: '#1f2c55', horizon: '#6a6796', glow: '#301a24', lit: '#4a5480', shade: '#3a4470', fog: 0.013 },
  { h: 20, zenith: '#0a1230', horizon: '#26355f', glow: '#05070c', lit: '#24305a', shade: '#202b52', fog: 0.014 },
];
const parsed = KEYS.map((k) => ({ h: k.h, fog: k.fog, c: [k.zenith, k.horizon, k.glow, k.lit, k.shade].map((s) => new Color(s)) }));

export interface Env { zenith: Color; horizon: Color; glow: Color; ambient: Color; sun: Color; bounce: Color; fog: number }
/** Albedo of the pale stone the palette was judged on. */
export const STONE = new Color('#eeebe5');
const lit = new Color(), shade = new Color();
export const makeEnv = (): Env => ({ zenith: new Color(), horizon: new Color(), glow: new Color(), ambient: new Color(), sun: new Color(), bounce: new Color(), fog: 0 });

export const sampleEnv = (hour: number, out: Env): Env => {
  let i = 0;
  while (i < parsed.length - 2 && hour > parsed[i + 1]!.h) i++;
  const a = parsed[i]!, b = parsed[i + 1]!;
  let t = Math.min(1, Math.max(0, (hour - a.h) / (b.h - a.h)));
  t = t * t * (3 - 2 * t);
  [out.zenith, out.horizon, out.glow, lit, shade].forEach((c, k) => c.lerpColors(a.c[k]!, b.c[k]!, t));
  out.fog = a.fog + (b.fog - a.fog) * t;
  out.ambient.copy(shade); out.ambient.r /= STONE.r; out.ambient.g /= STONE.g; out.ambient.b /= STONE.b;
  out.sun.setRGB((lit.r - shade.r) / STONE.r, (lit.g - shade.g) / STONE.g, (lit.b - shade.b) / STONE.b);
  out.bounce.copy(lit).multiplyScalar(0.55);
  return out;
};
/** `lit` is judged on the ground, so grazing sun still lights the plaza fully and a wall facing it never burns out. */
export const groundLift = (sunDir: Vector3): number => 1 / Math.max(0.02, -sunDir.y);
