// node scripts/sheet.mjs <out.png> <cols> <cell width> files…  : contact sheet, so several captures can be judged side by side
import sharp from 'sharp';
const [out, cols, cw, ...f] = process.argv.slice(2);
const im = await Promise.all(f.map((x) => sharp(x).resize({ width: +cw }).toBuffer({ resolveWithObject: true })));
const rows = []; for (let i = 0; i < im.length; i += +cols) rows.push(im.slice(i, i + +cols));
let y = 0; const c = []; for (const r of rows) { r.forEach((m, i) => c.push({ input: m.data, left: i * (+cw + 8), top: y })); y += Math.max(...r.map((m) => m.info.height)) + 8; }
await sharp({ create: { width: +cols * (+cw + 8) - 8, height: y - 8, channels: 3, background: '#f0f' } }).composite(c).png().toFile(out);
