import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat } from 'three';
import { rng } from '../solver/math';

/** Tiling stone texture. R: broad cloud, G: fine grain, B: sparse pits, A: mid. */
export const stoneNoise = (anisotropy: number, n = 256): DataTexture => {
  const r = rng(11), d = new Uint8Array(n * n * 4);
  const layer = (cells: number) => {
    const g = Float32Array.from({ length: cells * cells }, r), k = cells / n;
    return (x: number, y: number) => {
      const X = x * k, Y = y * k, i = X | 0, j = Y | 0; let u = X - i, v = Y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
      const a = (p: number, q: number) => g[(q % cells) * cells + (p % cells)]!;
      return (a(i, j) * (1 - u) + a(i + 1, j) * u) * (1 - v) + (a(i, j + 1) * (1 - u) + a(i + 1, j + 1) * u) * v;
    };
  };
  const A = [4, 8, 16, 32].map(layer), B = [64, 128, 256].map(layer), C = [32, 64].map(layer), P = layer(128);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (y * n + x) * 4;
    d[i] = 255 * A.reduce((s, f, k) => s + f(x, y) * 0.533 * 0.5 ** k, 0);
    d[i + 1] = 255 * B.reduce((s, f) => s + f(x, y) / 3, 0);
    d[i + 2] = 255 * Math.max(0, (P(x, y) - 0.8) * 5);
    d[i + 3] = 255 * C.reduce((s, f) => s + f(x, y) / 2, 0);
  }
  const t = new DataTexture(d, n, n, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = anisotropy; t.needsUpdate = true;
  return t;
};
