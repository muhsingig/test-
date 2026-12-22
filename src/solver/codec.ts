/** Compact form of a solved sculpture: 16-bit outlines, planes and flags. About 60 bytes a shard. */
import type { V3 } from './math';
import type { Light, Plate, Receiver, ShardSet } from './solve';

const sg = (v: number) => (v < 0 ? -1 : 1);
export const encode = (sets: readonly ShardSet[]): Uint8Array => {
  const out: number[] = [];
  const u8 = (v: number) => out.push(v & 255), u16 = (v: number) => out.push(v & 255, (v >> 8) & 255), i16 = (v: number) => u16(Math.max(-32767, Math.min(32767, Math.round(v))) & 65535);
  const f32 = (...v: number[]) => out.push(...new Uint8Array(new Float32Array(v).buffer));
  u8(sets.length);
  for (const s of sets) {
    const dir = 'dir' in s.light; u8(dir ? 0 : 1); f32(...('dir' in s.light ? s.light.dir : s.light.pos), ...s.rec.origin, ...s.rec.u, ...s.rec.v);
    let q = 1e-6, w = 1e-6;
    for (const p of s.plates) { for (const v of p.x0) q = Math.max(q, Math.abs(v)); for (const c of p.pieces) for (const v of c.p) w = Math.max(w, Math.abs(v)); }
    const kq = 32767 / q, kw = 32767 / w; f32(q, w); u16(s.plates.length);
    for (const p of s.plates) {
      for (const v of p.x0) i16(v * kq);
      const l = Math.abs(p.n[0]) + Math.abs(p.n[1]) + Math.abs(p.n[2]); let a = p.n[0] / l, b = p.n[1] / l;
      if (p.n[2] < 0) [a, b] = [(1 - Math.abs(b)) * sg(a), (1 - Math.abs(a)) * sg(b)];
      i16(a * 32767); i16(b * 32767); u16(p.t * 10000); u8(p.m); u8(Math.floor(p.k * 256)); u8(p.pieces.length);
      for (const c of p.pieces) { u8(c.e.length); u16(c.e.reduce((m, e, i) => m | (e << i), 0)); for (const v of c.p) i16(v * kw); }
    }
  }
  return Uint8Array.from(out);
};
export const decode = (buf: ArrayBuffer): ShardSet[] => {
  const d = new DataView(buf); let o = 0;
  const u8 = () => d.getUint8(o++), u16 = () => { o += 2; return d.getUint16(o - 2, true); }, i16 = () => { o += 2; return d.getInt16(o - 2, true); }, f32 = () => { o += 4; return d.getFloat32(o - 4, true); };
  const v3 = (): V3 => [f32(), f32(), f32()];
  return Array.from({ length: u8() }, () => {
    const point = u8(), l = v3(), light: Light = point ? { pos: l } : { dir: l }, rec: Receiver = { origin: v3(), u: v3(), v: v3() }, q = f32() / 32767, w = f32() / 32767;
    const plates: Plate[] = Array.from({ length: u16() }, () => {
      const x0: V3 = [i16() * q, i16() * q, i16() * q]; let a = i16() / 32767, b = i16() / 32767; const z = 1 - Math.abs(a) - Math.abs(b);
      if (z < 0) [a, b] = [(1 - Math.abs(b)) * sg(a), (1 - Math.abs(a)) * sg(b)];
      const L = Math.hypot(a, b, z), n: V3 = [a / L, b / L, z / L], t = u16() / 10000, m = u8(), k = u8() / 256;
      return { x0, n, t, m, k, pieces: Array.from({ length: u8() }, () => { const c = u8(), e = u16(); return { e: Array.from({ length: c }, (_, i) => (e >> i) & 1), p: Array.from({ length: c * 2 }, () => i16() * w) }; }) };
    });
    return { light, rec, plates };
  });
};
