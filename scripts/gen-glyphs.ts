/** Cuts Archivo Expanded Black into flattened outlines (cap height = 1000) for the solver. */
import * as fk from 'fontkit';
import { writeFileSync, mkdirSync } from 'node:fs';

const fontkit = fk as any;
const DIR = 'node_modules/@fontsource-variable/archivo/files/';
const fonts = ['archivo-latin-standard-normal.woff2', 'archivo-latin-ext-standard-normal.woff2'].map((f) =>
  (fontkit.openSync(DIR + f) as any).getVariation({ wght: 900, wdth: 125 }),
);
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => String.fromCodePoint(a + i));
const upper = (cs: string[]) => cs.filter((c) => c === c.toUpperCase());
/** What a visitor may type at night. */
const LIVE = [...range(65, 90), ...range(48, 57), ...' .!?&\'-+', ...upper(range(0xc0, 0xde)).filter((c) => c !== '×')];
/** What NAME and project titles may use. */
const BUILD = [...LIVE, ...',:/#@()"’–', ...upper(range(0x100, 0x17f)), 'Ș', 'Ț', 'ẞ'];

const flat = (cmds: { command: string; args: number[] }[], k: number) => {
  const out: number[][] = [];
  let c: number[] = [], x = 0, y = 0;
  const put = (a: number, b: number) => {
    const X = Math.round(a * k), Y = Math.round(b * k), n = c.length;
    if (n && c[n - 2] === X && c[n - 1] === Y) return;
    c.push(X, Y);
  };
  const end = () => {
    if (c.length >= 2 && c[0] === c[c.length - 2] && c[1] === c[c.length - 1]) c.length -= 2;
    if (c.length >= 6) out.push(c);
    c = [];
  };
  for (const { command, args: a } of cmds) {
    if (command === 'moveTo') { end(); put(a[0]!, a[1]!); }
    else if (command === 'lineTo') put(a[0]!, a[1]!);
    else if (command === 'quadraticCurveTo' || command === 'bezierCurveTo') {
      const q = command[0] === 'q';
      const [x1, y1, x2, y2] = q
        ? [x + (2 / 3) * (a[0]! - x), y + (2 / 3) * (a[1]! - y), a[2]! + (2 / 3) * (a[0]! - a[2]!), a[3]! + (2 / 3) * (a[1]! - a[3]!)]
        : [a[0]!, a[1]!, a[2]!, a[3]!];
      const X = a[a.length - 2]!, Y = a[a.length - 1]!;
      const n = Math.max(2, Math.ceil(Math.sqrt(Math.hypot(X - x, Y - y) * k) / 6));
      for (let i = 1; i <= n; i++) {
        const t = i / n, s = 1 - t;
        put(s * s * s * x + 3 * s * s * t * x1 + 3 * s * t * t * x2 + t * t * t * X, s * s * s * y + 3 * s * s * t * y1 + 3 * s * t * t * y2 + t * t * t * Y);
      }
    } else if (command === 'closePath') end();
    if (a.length) { x = a[a.length - 2]!; y = a[a.length - 1]!; }
  }
  end();
  return out;
};

const make = (chars: string[]) => {
  const glyphs: Record<string, { w: number; c: number[][] }> = {};
  const has = (f: any, ch: string) => f.hasGlyphForCodePoint(ch.codePointAt(0)!);
  for (const ch of new Set(chars)) {
    const f = fonts.find((f) => has(f, ch));
    if (!f) continue;
    const k = 1000 / f.capHeight, g = f.glyphForCodePoint(ch.codePointAt(0)!);
    glyphs[ch] = { w: Math.round(g.advanceWidth * k), c: flat(g.path.commands, k) };
  }
  const kern: Record<string, number> = {}, f = fonts[0]!, k = 1000 / f.capHeight;
  const ks = Object.keys(glyphs).filter((c) => /[A-Z0-9.&]/.test(c));
  for (const a of ks) for (const b of ks) {
    const r = f.layout(a + b), d = Math.round((r.positions[0].xAdvance - r.glyphs[0].advanceWidth) * k);
    if (Math.abs(d) > 4) kern[a + b] = d;
  }
  return { glyphs, kern };
};
mkdirSync('src/generated', { recursive: true });
for (const [name, set] of [['glyphs-live', LIVE], ['glyphs-build', BUILD]] as const) {
  const d = make([...set]);
  writeFileSync(`src/generated/${name}.json`, JSON.stringify(d));
  console.log(name, Object.keys(d.glyphs).length, 'glyphs', Object.keys(d.kern).length, 'kerns');
}
