/** Solver bench: look at any sculpture, turn its light, and score what the GPU really draws. */
import { PIGMENT } from './gl/shaders';
import { DataTexture, GLSL3, Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, TextureLoader, type Texture, Vector3, Vector4, WebGLRenderTarget } from 'three';
import glyphs from './generated/glyphs-build.json';
import { single, type Sculpture } from './gl/sculpture';
import { COMMON, SHADOW } from './gl/shaders';
import { Stage, TIERS } from './gl/stage';
import { cross, norm, rotate, type V3 } from './solver/math';
import { hero } from './scene/hero';
import { fixed } from './scene/spec';
import { liveWord, TORCH_SOFT } from './scene/spec-word';
import type { Solved } from './solver/recipes';
import { bitmap, fillRegions, iou, iouAligned } from './solver/score';
import { bounds } from './solver/shapes';
import { glassArt } from './ui/data';


const set = glyphs as never;
// exactly what the site shows, plus any word: "word:HELLO", "tall:HELLO"
const FIXED = fixed(set);
const make = (k: string): Solved => {
  const w = /^(word|tall):(.+)$/.exec(k); if (!w) return FIXED[k]!();
  return liveWord(w[2]!, w[1] === 'tall', set);
};
const SOFT = (k: string): number => (k.startsWith('name') ? hero.softness : /^(word|tall|phrase)/.test(k) ? TORCH_SOFT : k.startsWith('object') ? 0.0035 : 0.0047);
const $ = <T extends HTMLElement>(i: string) => document.getElementById(i) as T;
const canvas = $<HTMLCanvasElement>('c'), pick = $<HTMLSelectElement>('s'), turn = $<HTMLInputElement>('a'), raise = $<HTMLInputElement>('e'), hour = $<HTMLInputElement>('h'), out = $<HTMLOutputElement>('o');
const stage = new Stage(canvas, TIERS[2]!);
for (const k of Object.keys(FIXED)) pick.add(new Option(k));
const wall = stage.addSlab({ x: 0, z: -0.3, yaw: 0, w: 17, h: 5.6, d: 0.6 });
let now = '', sol: Solved, sc: Sculpture | null = null;

const clear = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); clear.needsUpdate = true;
const pictures = new Map<string, Texture>();
/** The painting a project's glass carries. */
const paintingOf = async (k: string): Promise<Texture | null> => {
  const slug = /^work-(.+)$/.exec(k)?.[1]; if (!slug) return null; const had = pictures.get(slug); if (had) return had;
  const t = await new TextureLoader().loadAsync(glassArt(slug)); t.colorSpace = 'srgb'; pictures.set(slug, t); return t;
};

const load = (k: string) => {
  sc?.dispose(); now = k; sol = make(k);
  sc = single(stage.gl, stage.u, sol.sets, sol.frame); sc.piece.part.picture.value = pictures.get(k.slice(5)) ?? clear;
  stage.scene.add(sc.group); wall.visible = !k.startsWith('name');
  hour.value = k.startsWith('name') ? '7' : /^(word|tall|phrase)/.test(k) ? '20' : '9.5';
};
const lightFor = (i: number, az: number, el: number): { dir: Vector3 } | { pos: Vector3 } => {
  const l = sol.solutions[i]!.light;
  if ('dir' in l) { let d = rotate(l.dir, [0, 1, 0], -az); d = rotate(d, norm(cross(d, [0, 1, 0])), el); return { dir: new Vector3(...d) }; }
  const t = [0, 2.7, 5.6] as V3, o = l.pos.map((v, k) => v - t[k]!) as unknown as V3; let d = rotate(o, [0, 1, 0], -az); d = rotate(d, norm(cross(d, [0, 1, 0])), el);
  return { pos: new Vector3(d[0] + t[0], d[1] + t[1], d[2] + t[2]) };
};
let which = 1;
const draw = () => {
  const i = Math.min(which, sol.solutions.length - 1), l = lightFor(i, +turn.value, +raise.value);
  sc!.map.info.w = SOFT(now); stage.cast(l, sc); stage.u.uTorch!.value.w = 0;
  if ('pos' in l) { stage.u.uTorch!.value.set(l.pos.x, l.pos.y, l.pos.z, 2.2); stage.u.uTorchDir!.value.set(0, 2.6, 0).sub(l.pos).normalize(); stage.setTime(+hour.value, new Vector3(0.1, -1, -0.2)); }
  else stage.setTime(+hour.value, l.dir);
  const k = now;
  if (k.startsWith('name')) { stage.camera.position.set(2, 9, 25); stage.camera.lookAt(0, 2.2, -4); } else { stage.camera.position.set(0.5, 2.2, 21); stage.camera.lookAt(0.2, 4.2, 0); }
  stage.resize(innerWidth, innerHeight, Math.min(devicePixelRatio, 2)); stage.render();
  out.textContent = `${sc!.piece.shards} shards, ${sc!.piece.triangles} triangles`;
};

/** Render the receiver with the site's own shadow lookup and compare it with the target. */
const see = (i: number, az: number, el: number, b0: { x0: number; x1: number; y0: number; y1: number }, res: number, pad: number) => {
  sc!.map.info.w = SOFT(now);
  const s = sol.solutions[i]!, b = { x0: b0.x0 - pad, x1: b0.x1 + pad, y0: b0.y0 - pad, y1: b0.y1 + pad };
  const T = fillRegions(bitmap(b, res), s.target), l = lightFor(i, az, el); stage.cast(l, sc); stage.setTime(9, 'dir' in l ? l.dir : new Vector3(0, -1, 0)); stage.render();
  const rt = new WebGLRenderTarget(T.w, T.h, { depthBuffer: false }), sn = new Scene(), cam = new OrthographicCamera();
  const m = new ShaderMaterial({ glslVersion: GLSL3, depthTest: false, uniforms: { ...stage.u, O: { value: new Vector3(...s.rec.origin) }, U: { value: new Vector3(...s.rec.u) }, V: { value: new Vector3(...s.rec.v) }, B: { value: new Vector4(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0) }, uBoxes: { value: 0 } },
    vertexShader: 'out vec2 q; void main() { q = uv; gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }',
    fragmentShader: `${COMMON.replace('precision highp float;', '')}${SHADOW} in vec2 q; out vec4 o; uniform vec3 O, U, V; uniform vec4 B; void main() { vec2 t = B.xy + q * B.zw; vec3 c = lightAt(O + U * t.x + V * t.y, 1.0); o = vec4(c, 1.0); }` });
  sn.add(new Mesh(new PlaneGeometry(1, 1), m)); stage.gl.setRenderTarget(rt); stage.gl.render(sn, cam);
  const px = new Uint8Array(T.w * T.h * 4); stage.gl.readRenderTargetPixels(rt, 0, 0, T.w, T.h, px); stage.gl.setRenderTarget(null); rt.dispose(); m.dispose();
  return { px, T, b };
};
/** The grid is fine and deliberately off the target's own edges: a straight edge running through pixel centres would be a coin toss.
 * IoU of the shadow on the GPU against the target, behind clear glass. Off the solution, the best over every shift. */
const score = (i: number, az: number, el: number, res?: number) => {
  const b0 = bounds(sol.solutions[i]!.target), h = b0.y1 - b0.y0, r = (res ?? Math.min(120, 183 / Math.min(h, 4))) * (az || el ? 0.37 : 1), old = sc!.piece.part.picture.value; sc!.piece.part.picture.value = clear;
  const { px, T, b } = see(i, az, el, b0, r, h * 0.2467); sc!.piece.part.picture.value = old;
  const S = bitmap(b, r); for (let k = 0; k < S.d.length; k++) S.d[k] = Math.max(px[4 * k]!, px[4 * k + 1]!, px[4 * k + 2]!) < 128 ? 1 : 0; // in shadow = more than half the light is gone, the geometric edge of a penumbra
  return az || el ? iouAligned(T, S) : iou(T, S);
};
/** How far the light on the wall is from the painting, 0..1, over the picture and away from the symbol. */
// The pigment is undone first, so this compares painting with painting.
const picture = async (k: string, az = 0) => {
  const t = await paintingOf(k); show(k, 1); if (!t || !sol.frame) return null; sc!.piece.part.picture.value = t;
  const [x, y, w, h] = sol.frame, W = 160, H = Math.round((W * h) / w), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!; g.drawImage(t.image as HTMLImageElement, 0, 0, W, H);
  const src = g.getImageData(0, 0, W, H).data, { px, T } = see(1, az, 0, { x0: x, x1: x + w, y0: y, y1: y + h }, W / w, 0), srgb = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055) * 255;
  let sum = 0, n = 0; for (let j = 2; j < H - 2; j++) for (let i = 2; i < W - 2; i++) { if (T.d[(j - 2) * T.w + i] || T.d[(j + 2) * T.w + i] || T.d[j * T.w + i - 2] || T.d[j * T.w + i + 2]) continue; for (let q = 0; q < 3; q++) { sum += Math.abs(srgb((px[4 * (j * T.w + i) + q]! / 255) ** (1 / PIGMENT)) - src[4 * ((H - 1 - j) * W + i) + q]!) / 255; n++; } }
  draw(); return sum / n;
};
const show = (k: string, i: number, az = 0, el = 0) => { if (now !== k || !sc) { pick.value = k; load(k); } which = i; turn.value = String(az); raise.value = String(el); draw(); };
pick.onchange = () => { load(pick.value); draw(); }; for (const e of [turn, raise, hour]) e.oninput = draw; onresize = draw;
Object.assign(window, { lab: { show, score, picture,  names: Object.keys(FIXED), solutions: () => sol.solutions.length } });
show('name-wide', 0); document.documentElement.dataset.ready = '1';
