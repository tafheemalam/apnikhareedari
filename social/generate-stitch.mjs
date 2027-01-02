// Elegant portrait post (1080x1350) in the "Stitch" style: serif title, 1 big + 2 small photos, maroon price pill.
// Usage: node generate-stitch.mjs [spec.json=stitch.json] [outdir=out] [slug ...]
// spec: [{slug,title,tagline,photos?}]. Missing photos -> first 3 images; fewer than 3 images -> zoomed close-ups of the first.
// Also writes captions.md into outdir when spec has more than one product.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const API = 'https://apnikhareedari.pk/api';
const num = (n) => Number(n).toLocaleString('en-US', { maximumFractionDigits: 0 });
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const specFile = process.argv[2] || 'stitch.json';
const outDir = process.argv[3] || 'out';
const specs = JSON.parse(readFileSync(join(here, specFile), 'utf8'));
const wanted = process.argv.slice(4);
const out2 = join(here, outDir);
mkdirSync(out2, { recursive: true });
let md = '# Stitch-style posts – captions\n\nFacebook links are clickable; Instagram/TikTok say link in bio.\n\n';
let idx = 0;

for (const spec of specs.filter((s) => !wanted.length || wanted.includes(s.slug))) {
  const p = (await (await fetch(`${API}/products/${spec.slug}`)).json()).data;
  const n = p.images.length;
  const idxs = spec.photos || [0, 1, 2].filter((i) => i < n);
  const urls = [], zoom = [];
  for (const i of idxs) {
    const r = await fetch(p.images[i].url);
    urls.push(`data:${r.headers.get('content-type')};base64,${Buffer.from(await r.arrayBuffer()).toString('base64')}`);
    zoom.push('');
  }
  while (urls.length < 3) { // close-up fallbacks of the first photo
    urls.push(urls[0]);
    zoom.push(urls.length === 2 ? 'background-size:220%;background-position:28% 32%' : 'background-size:220%;background-position:72% 70%');
  }
  const on = p.is_on_sale && Number(p.price) > Number(p.current_price);
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}
body{width:1080px;height:1350px;position:relative;overflow:hidden;font-family:Georgia,'Times New Roman',serif;background:linear-gradient(170deg,#f1e4cd 0%,#e7d2ae 100%)}
.arc{position:absolute;border-radius:50%;background:#dcc39a;opacity:.55}
.topbar{position:absolute;left:330px;right:0;top:0;height:14px;background:#3b2418}
h1{position:absolute;left:0;right:130px;top:50px;text-align:center;font-size:${Math.min(88, Math.floor(1180 / spec.title.length))}px;font-weight:400;letter-spacing:2px;text-transform:uppercase;color:#3b2418;white-space:nowrap;padding:0 40px}
.tag{position:absolute;left:0;right:0;top:172px;text-align:center;font-size:46px;font-style:italic;color:#3b2418}
.ribbon{position:absolute;right:26px;top:0;width:110px;height:150px;background:linear-gradient(160deg,#e9cf8c,#b58a32 55%,#e3c373);clip-path:polygon(0 0,100% 0,100% 100%,50% 82%,0 100%);display:flex;align-items:flex-start;justify-content:center;padding-top:40px;font:700 34px Georgia,serif;color:#3b2418}
.fr{z-index:1;position:absolute;background:#fff;padding:14px;border-radius:54px;box-shadow:0 22px 44px rgba(59,36,24,.38);overflow:hidden}
.fr div{width:100%;height:100%;border-radius:42px;background-size:cover;background-position:center}
.price{position:absolute;left:56px;top:1070px;min-width:430px;background:linear-gradient(#7a1232,#560c24);color:#fff;border:6px solid #d6b15a;border-radius:34px;padding:16px 40px;text-align:center;font:700 62px 'Segoe UI',Arial,sans-serif;box-shadow:0 10px 24px rgba(0,0,0,.3)}
.price s{display:block;font-size:28px;font-weight:500;color:#f1d9b0;margin-top:2px}
.bar{position:absolute;left:0;right:0;bottom:0;height:100px;background:#3b2418;color:#f7ecd9;display:flex;align-items:center;justify-content:space-between;padding:0 40px;font:500 32px 'Segoe UI',Arial,sans-serif}
</style></head><body>
<div class="arc" style="width:760px;height:760px;left:-300px;top:760px"></div>
<div class="arc" style="width:620px;height:620px;right:-260px;top:-180px;opacity:.35"></div>
<div class="topbar"></div>
<h1>${esc(spec.title)}</h1>
<div class="tag">${esc(spec.tagline)}</div>
<div class="ribbon">NEW</div>
<div class="fr" style="left:50px;top:270px;width:700px;height:740px"><div style="background-image:url(${urls[0]})"></div></div>
<div class="fr" style="left:660px;top:318px;width:380px;height:410px;transform:rotate(3deg)"><div style="background-image:url(${urls[1]});${zoom[1]}"></div></div>
<div class="fr" style="left:630px;top:780px;width:410px;height:390px;transform:rotate(-3deg)"><div style="background-image:url(${urls[2]});${zoom[2]}"></div></div>
<div class="price">Rs. ${num(p.current_price)}${on ? `<s>Rs. ${num(p.price)}</s>` : ''}</div>
<div class="bar"><span>Cash on Delivery - All Pakistan</span><span>https://apnikhareedari.pk</span></div>
</body></html>`;
  idx++;
  const base = specs.length > 1 ? `${String(idx).padStart(2, '0')}-${spec.slug.slice(0, 40)}` : `${spec.slug}-stitch`;
  const link = `https://apnikhareedari.pk/products/${spec.slug}`;
  const line = `✨ ${spec.title} – ${spec.tagline}\n💰 Rs. ${num(p.current_price)}${on ? ` (was Rs. ${num(p.price)})` : ''}\n🚚 Cash on Delivery all over Pakistan`;
  const tags = '#ApniKhareedari #OnlineShoppingPakistan #CashOnDelivery #NewArrival #Pakistan';
  md += `## ${String(idx).padStart(2, '0')}. ${spec.title}\nImage: \`${base}.png\`\n\n**Facebook**\n\`\`\`\n${line}\n\n🛒 Order: ${link}?utm_source=facebook&utm_medium=post&utm_campaign=new-arrivals\n\n${tags}\n\`\`\`\n**Instagram**\n\`\`\`\n${line}\n\n🛒 Order at apnikhareedari.pk – link in bio!\n\n${tags}\n\`\`\`\n**TikTok**\n\`\`\`\n${spec.title} – Rs. ${num(p.current_price)} 🔥 Cash on Delivery all Pakistan 🇵🇰 Link in bio! ${tags} #fyp\n\`\`\`\n\n`;
  writeFileSync(join(out2, base + '.html'), html);
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--window-size=1080,1350', '--virtual-time-budget=4000',
    `--screenshot=${resolve(out2, base + '.png')}`, 'file:///' + resolve(out2, base + '.html').replace(/\\/g, '/')], { stdio: 'ignore' });
  console.log('made', join(out2, base + '.png'));
}

if (specs.length > 1) writeFileSync(join(out2, 'captions.md'), md);
