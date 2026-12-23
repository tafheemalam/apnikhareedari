// One 1080x1080 post with the three Nova storage boxes + caption file.
// Usage: node generate-combo.mjs   (uses simple.json specs, order 4 -> 6 -> 8)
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

const specs = JSON.parse(readFileSync(join(here, 'simple.json'), 'utf8')).reverse();
const cards = [];
for (const spec of specs) {
  const p = (await (await fetch(`${API}/products/${spec.slug}`)).json()).data;
  const img = await fetch(p.images[spec.img].url);
  const buf = Buffer.from(await img.arrayBuffer());
  const dataUrl = `data:${img.headers.get('content-type')};base64,${buf.toString('base64')}`;
  const [cx, cy, cw] = spec.crop;
  const W = 316, scale = W / cw;
  cards.push({ spec, p, dataUrl, cx, cy, scale, natW: sizeOf(buf) });
}

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}
body{width:1080px;height:1080px;position:relative;overflow:hidden;font-family:'Segoe UI',Arial,sans-serif;background:linear-gradient(135deg,#fdf3e1,#e6f4ea)}
h1{position:absolute;left:0;right:0;top:44px;text-align:center;font-size:76px;font-weight:900;color:#14352a;letter-spacing:-1px}
.sub{position:absolute;left:50%;transform:translateX(-50%);top:140px;background:#ffd23f;color:#3b2a00;font-weight:800;font-size:32px;padding:10px 30px;border-radius:14px;box-shadow:0 4px 0 #d4a900;white-space:nowrap}
.row{position:absolute;left:56px;right:56px;top:262px;display:flex;gap:16px}
.card{width:316px;background:#fff;border-radius:30px;box-shadow:0 16px 40px rgba(20,53,42,.2);overflow:hidden;text-align:center}
.ph{position:relative;width:316px;height:316px;overflow:hidden}
.ph img{position:absolute}
.n{background:#000;color:#fff;font-weight:800;font-size:34px;padding:16px 0 20px}
.pr{background:#e11d48;color:#fff;font-weight:900;font-size:48px;padding:16px 0 18px}
.tags{position:absolute;left:56px;right:56px;top:836px;display:flex;justify-content:center;gap:14px}
.tags span{background:#fff;border:3px solid #14532d;color:#14532d;font-weight:800;font-size:24px;padding:6px 20px;border-radius:30px}
.cod{position:absolute;left:0;right:0;bottom:0;height:100px;background:#14532d;color:#fff;display:flex;align-items:center;justify-content:space-between;padding:0 56px}
.cod .l{font-size:34px;font-weight:900}.cod .l em{font-style:normal;color:#ffd23f}
.cod .r{font-size:30px;font-weight:800;background:#fff;color:#14532d;padding:10px 26px;border-radius:40px}
</style></head><body>
<h1>Nova Storage Boxes</h1>
<div class="sub">Choose Your Size • Locking Lid</div>
<div class="row">${cards.map((c) => `<div class="card"><div class="ph"><img src="${c.dataUrl}" style="left:${-c.cx * c.scale}px;top:${-c.cy * c.scale}px;width:${c.natW * c.scale}px"></div><div class="n">${c.spec.size}</div><div class="pr">Rs ${num(c.p.current_price)}</div></div>`).join('')}</div>
<div class="tags"><span>Dry Fruits</span><span>Snacks</span><span>Spices</span><span>Sweets</span></div>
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
