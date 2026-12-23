// Simple label-style 1080x1080 posts: photo + black title label + red price tag + black size label.
// Usage: node generate-simple.mjs [slug ...]   (specs in simple.json; crop = [x, y, w, h] in source px)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'out');
mkdirSync(out, { recursive: true });
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const API = 'https://apnikhareedari.pk/api';
const num = (n) => Number(n).toLocaleString('en-US', { maximumFractionDigits: 0 });
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

const specs = JSON.parse(readFileSync(join(here, 'simple.json'), 'utf8'));
const wanted = process.argv.slice(2);

for (const spec of specs.filter((s) => !wanted.length || wanted.includes(s.slug))) {
  const p = (await (await fetch(`${API}/products/${spec.slug}`)).json()).data;
  const img = await fetch(p.images[spec.img].url);
  const dataUrl = `data:${img.headers.get('content-type')};base64,${Buffer.from(await img.arrayBuffer()).toString('base64')}`;
  const [cx, cy, cw] = spec.crop;
  const scale = 1080 / cw;

  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
  *{box-sizing:border-box;margin:0}
  body{width:1080px;height:1080px;position:relative;overflow:hidden;background:#eee;font-family:'Segoe UI',Arial,sans-serif}
  img{position:absolute;left:${-cx * scale}px;top:${-cy * scale}px;width:var(--w);image-rendering:auto}
  .title{position:absolute;left:60px;top:60px;background:#000;color:#fff;font-weight:700;font-size:92px;line-height:1;padding:26px 48px 32px;border-radius:44px}
  .price{position:absolute;right:148px;top:234px;background:#ef4444;color:#fff;font-weight:700;font-size:54px;line-height:1;padding:14px 28px;border-radius:14px}
  .size{position:absolute;right:50px;bottom:50px;background:#000;color:#fff;font-weight:700;font-size:62px;line-height:1;padding:20px 36px 26px;border-radius:32px}
  .site{position:absolute;left:50px;bottom:50px;background:rgba(255,255,255,.92);color:#14532d;font-weight:800;font-size:24px;padding:10px 22px;border-radius:30px}
  </style></head><body>
  <img id="i" src="${dataUrl}" style="--w:${(await sizeOf(dataUrl)) * scale}px">
  <div class="title">${esc(spec.title)}</div>
  <div class="price">Rs ${num(p.current_price)}/-</div>
  <div class="size">${esc(spec.size)}</div>
  <div class="site">apnikhareedari.pk • COD</div>
  </body></html>`;

  const base = `${spec.slug}-simple`;
  writeFileSync(join(out, `${base}.html`), html);
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--window-size=1080,1080',
    '--virtual-time-budget=4000', `--screenshot=${resolve(out, base + '.png')}`, 'file:///' + resolve(out, base + '.html').replace(/\\/g, '/')], { stdio: 'ignore' });
  console.log('made', join(out, base + '.png'), `Rs ${num(p.current_price)}`);
}

// Natural width of an image data URL (WebP/PNG/JPEG) via a tiny header parse.
async function sizeOf(url) {
  const b = Buffer.from(url.split(',')[1], 'base64');
  if (b.toString('ascii', 0, 4) === 'RIFF') {
    const t = b.toString('ascii', 12, 16);
    if (t === 'VP8 ') return b.readUInt16LE(26) & 0x3fff;
    if (t === 'VP8L') return (b.readUInt32LE(21) & 0x3fff) + 1;
    if (t === 'VP8X') return b.readUIntLE(24, 3) + 1;
  }
  if (b[0] === 0x89) return b.readUInt32BE(16);
  throw new Error('unsupported image');
}
