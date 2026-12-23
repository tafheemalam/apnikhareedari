// One 1080x1080 post with the three Nova storage boxes + caption file.
// Usage: node generate-combo.mjs   (simple.json specs; 8-box big left 60%, 6 top-right, 4 bottom-right)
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

const specs = JSON.parse(readFileSync(join(here, 'simple.json'), 'utf8'));
const cards = [];
for (const spec of specs) {
  const p = (await (await fetch(`${API}/products/${spec.slug}`)).json()).data;
  const img = await fetch(p.images[spec.img].url);
  const buf = Buffer.from(await img.arrayBuffer());
  const dataUrl = `data:${img.headers.get('content-type')};base64,${buf.toString('base64')}`;
  cards.push({ spec, p, dataUrl, crop: spec.crop, natW: sizeOf(buf) });
}

// Panel: blurred backdrop + square crop contained and centred.
const panel = (c, x, y, w, h, big) => {
  const [cx, cy, cw] = c.crop;
  const side = Math.min(w, h), k = side / cw;
  const left = (w - side) / 2 - cx * k, top = (h - side) / 2 - cy * k;
  const kb = 1.25 * Math.max(w, h) / cw;
  return `<div class="pn" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px">
    <img class="bg" src="${c.dataUrl}" style="width:${c.natW * kb}px;left:${(w - cw * kb) / 2 - cx * kb}px;top:${(h - cw * kb) / 2 - cy * kb}px">
    <img src="${c.dataUrl}" style="width:${c.natW * k}px;left:${left}px;top:${top}px">
    <div class="sz ${big ? 'big' : ''}">${c.spec.size}</div>
    <div class="pt ${big ? 'big' : ''}">Rs ${num(c.p.current_price)}</div></div>`;
};
const [c8, c6, c4] = cards;
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}
body{width:1080px;height:1080px;position:relative;overflow:hidden;font-family:'Segoe UI',Arial,sans-serif;background:linear-gradient(135deg,#fdf3e1,#e6f4ea)}
h1{position:absolute;left:44px;top:26px;font-size:68px;line-height:1.1;font-weight:900;color:#c81e3a;letter-spacing:-1px;text-shadow:3px 3px 0 #fff}
.tag{position:absolute;left:44px;top:116px;background:#ffd8a8;color:#3b2a00;font-weight:800;font-size:30px;padding:8px 26px;border-radius:14px;transform:rotate(-1.5deg)}
.feat{position:absolute;right:40px;top:30px;display:flex;flex-direction:column;gap:10px}
.feat span{background:#14532d;color:#fff;font-weight:800;font-size:22px;padding:8px 20px;border-radius:30px;text-align:center}
.pn{position:absolute;border-radius:28px;overflow:hidden;background:#fff;box-shadow:0 10px 28px rgba(20,53,42,.25)}
.pn img{position:absolute;max-width:none}
.pn img.bg{filter:blur(22px) brightness(1.05)}
.sz{position:absolute;left:14px;bottom:14px;background:#000;color:#fff;font-weight:800;font-size:28px;padding:10px 22px 12px;border-radius:20px}
.sz.big{font-size:46px;padding:14px 34px 18px;border-radius:28px;left:20px;bottom:20px}
.pt{position:absolute;right:14px;top:14px;background:#111;color:#fff;font-weight:900;font-size:36px;padding:8px 20px;border-radius:14px;border:3px solid #ffd23f;transform:rotate(3deg)}
.pt.big{font-size:60px;padding:12px 30px;right:20px;top:20px;border-radius:18px}
.cod{position:absolute;left:0;right:0;bottom:0;height:76px;background:#14532d;color:#fff;display:flex;align-items:center;justify-content:space-between;padding:0 44px}
.cod .l{font-size:30px;font-weight:900}.cod .l em{font-style:normal;color:#ffd23f}
.cod .r{font-size:28px;font-weight:800;background:#fff;color:#14532d;padding:6px 24px;border-radius:40px}
</style></head><body>
<h1>NOVA STORAGE BOX</h1>
<div class="tag">Serve &amp; Store in Style • Locking Lid</div>
<div class="feat"><span>BPA-Free</span><span>See-Through</span></div>
${panel(c8, 44, 190, 620, 790, true)}
${panel(c6, 676, 190, 360, 388, false)}
${panel(c4, 676, 592, 360, 388, false)}
<div class="cod"><div class="l">Cash on Delivery <em>•</em> All Pakistan</div><div class="r">apnikhareedari.pk</div></div>
</body></html>`;

writeFileSync(join(out, 'nova-combo.html'), html);
execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--window-size=1080,1080', '--virtual-time-budget=4000',
  `--screenshot=${resolve(out, 'nova-combo.png')}`, 'file:///' + resolve(out, 'nova-combo.html').replace(/\\/g, '/')], { stdio: 'ignore' });

const url = (c, m) => `https://apnikhareedari.pk/products/${c.spec.slug}?utm_source=${m}&utm_medium=post&utm_campaign=nova-storage-boxes`;
const lines = cards.map((c) => `▫️ ${c.spec.size} – Rs ${num(c.p.current_price)}`).join('\n');
const links = (m) => cards.map((c) => `${c.spec.size}: ${url(c, m)}`).join('\n');
const tags = '#NovaStorageBox #StorageBox #DryFruitBox #KitchenOrganizer #HomeOrganization #KitchenEssentials #CashOnDelivery #OnlineShoppingPakistan #ApniKhareedari';
const caption = `# Nova Storage Boxes – combined post

Image: social/out/nova-combo.png

## Facebook caption (links are clickable)
\`\`\`
🥜 Nova Storage Boxes with Locking Lid – pick your size!

${lines}

✅ BPA-free, see-through, locking lid
✅ Perfect for dry fruits, snacks, spices & sweets
🚚 Cash on Delivery all over Pakistan

🛒 Order now:
${links('facebook')}

Browse all: https://apnikhareedari.pk/shop?utm_source=facebook&utm_medium=post&utm_campaign=nova-storage-boxes

${tags}
\`\`\`

## Instagram caption (links aren't clickable – use link in bio)
\`\`\`
🥜 Nova Storage Boxes with Locking Lid – pick your size!

${lines}

✅ BPA-free, see-through, locking lid
✅ Perfect for dry fruits, snacks, spices & sweets
🚚 Cash on Delivery all over Pakistan

🛒 Order at apnikhareedari.pk – link in bio!

${tags}
\`\`\`

## One post for both (Meta Business Suite)
\`\`\`
🥜 Nova Storage Boxes with Locking Lid – pick your size!

${lines}

✅ BPA-free, see-through, locking lid
✅ Perfect for dry fruits, snacks, spices & sweets
🚚 Cash on Delivery all over Pakistan

🛒 Order now: apnikhareedari.pk (Instagram: link in bio)

${tags}
\`\`\`
`;
writeFileSync(join(out, 'nova-combo-caption.md'), caption);
console.log('done');

function sizeOf(b) {
  if (b.toString('ascii', 0, 4) === 'RIFF') {
    const t = b.toString('ascii', 12, 16);
    if (t === 'VP8 ') return b.readUInt16LE(26) & 0x3fff;
    if (t === 'VP8L') return (b.readUInt32LE(21) & 0x3fff) + 1;
    if (t === 'VP8X') return b.readUIntLE(24, 3) + 1;
  }
  throw new Error('unsupported image');
}
