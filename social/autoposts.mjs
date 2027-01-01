// Auto-generates promo posts for the newest products: square 1080x1080 (FB/IG) + vertical 1080x1920 (TikTok/Reels/Stories)
// and out/auto/captions.md. Usage: node autoposts.mjs [count=40] [skip=0]
import { writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'out', 'auto');
mkdirSync(out, { recursive: true });
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const API = 'https://apnikhareedari.pk/api';
const COUNT = Number(process.argv[2] || 40), SKIP = Number(process.argv[3] || 0);
const num = (n) => Number(n).toLocaleString('en-US', { maximumFractionDigits: 0 });
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

const clean = (s) => s.replace(/^[\s•\t\-–]+/, '').replace(/\s+/g, ' ').trim();
function shortName(name) {
  let n = clean(name);
  const cut = n.split(/,| with | and /i)[0].trim();
  if (cut.length >= 12) n = cut;
  return n.length > 44 ? n.slice(0, 42).replace(/\s+\S*$/, '') : n;
}

// Collect newest in-stock products.
const list = [];
for (let page = 1; list.length < COUNT + SKIP && page <= 6; page++) {
  const j = (await (await fetch(`${API}/products?per_page=60&page=${page}`)).json()).data;
  for (const p of j.data) if (p.in_stock !== false && Number(p.stock_quantity) > 0) list.push(p);
  if (page >= j.last_page) break;
}
const picks = list.slice(SKIP, SKIP + COUNT);

const css = (H) => `*{box-sizing:border-box;margin:0}
body{width:1080px;height:${H}px;position:relative;overflow:hidden;font-family:'Segoe UI',Arial,sans-serif;background:linear-gradient(160deg,#fdf3e1 0%,#e6f4ea 100%)}
.blob{position:absolute;border-radius:50%;opacity:.5}
.title{position:absolute;left:50px;right:50px;top:${H > 1100 ? 160 : 44}px;background:#000;color:#fff;font-weight:800;text-align:center;line-height:1.08;padding:24px 34px 28px;border-radius:44px}
.photo{position:absolute;left:50px;right:50px;background:#fff;border-radius:40px;box-shadow:0 20px 50px rgba(20,53,42,.22);display:flex;align-items:center;justify-content:center;overflow:hidden}
.photo img{max-width:100%;max-height:100%;object-fit:contain}
.new{position:absolute;background:#ffd23f;color:#3b2a00;font-weight:900;font-size:40px;padding:12px 30px;border-radius:16px;transform:rotate(-6deg);box-shadow:0 6px 0 #d4a900}
.pr{position:absolute;background:#e11d48;color:#fff;border-radius:26px;padding:16px 34px;text-align:center;box-shadow:0 10px 24px rgba(225,29,72,.45);transform:rotate(-3deg)}
.pr .now{font-size:68px;font-weight:900;line-height:1}
.pr .was{font-size:28px;text-decoration:line-through;opacity:.85;margin-top:4px}
.pr .off{display:inline-block;background:#ffd23f;color:#3b2a00;font-weight:900;font-size:26px;padding:2px 14px;border-radius:12px;margin-top:6px}
.cta{position:absolute;left:50px;right:50px;top:1560px;background:#ffd23f;color:#3b2a00;font-weight:900;font-size:56px;text-align:center;padding:26px 0;border-radius:60px;box-shadow:0 8px 0 #d4a900}
.cod{position:absolute;left:0;right:0;bottom:0;height:${H > 1100 ? 130 : 96}px;background:#14532d;color:#fff;display:flex;align-items:center;justify-content:space-between;padding:0 50px}
.cod .l{font-size:${H > 1100 ? 36 : 32}px;font-weight:900}.cod .l em{font-style:normal;color:#ffd23f}
.cod .r{font-size:${H > 1100 ? 32 : 28}px;font-weight:800;background:#fff;color:#14532d;padding:10px 24px;border-radius:40px}`;

function page(H, p, dataUrl, name) {
  const sq = H < 1100;
  const on = p.is_on_sale && Number(p.price) > Number(p.current_price);
  const off = on ? Math.round(((p.price - p.current_price) / p.price) * 100) : 0;
  const fs = name.length > 30 ? (sq ? 58 : 66) : name.length > 20 ? (sq ? 70 : 80) : (sq ? 84 : 96);
  const photoTop = sq ? 230 : 440, photoH = sq ? 640 : 1000;
  return `<!doctype html><html><head><meta charset="utf-8"><style>${css(H)}
.title{font-size:${fs}px}.photo{top:${photoTop}px;height:${photoH}px}
.new{right:${sq ? 70 : 70}px;top:${photoTop - 24}px}
.pr{left:${sq ? 70 : 70}px;top:${photoTop + photoH - 150}px}</style></head><body>
<div class="blob" style="width:420px;height:420px;background:#ffe3a3;left:-140px;top:-140px"></div>
<div class="blob" style="width:520px;height:520px;background:#bfe6c8;right:-200px;bottom:${sq ? 60 : 200}px"></div>
<div class="title">${esc(name)}</div>
<div class="photo"><img src="${dataUrl}"></div>
<div class="new">NEW</div>
<div class="pr"><div class="now">Rs. ${num(p.current_price)}</div>${on ? `<div class="was">Rs. ${num(p.price)}</div><div class="off">${off}% OFF</div>` : ''}</div>
${sq ? '' : '<div class="cta">🛒 Order Now • Link in Bio</div>'}
<div class="cod"><div class="l">Cash on Delivery <em>•</em> All Pakistan</div><div class="r">apnikhareedari.pk</div></div>
</body></html>`;
}

const shot = (html, base, H) => {
  const f = join(out, base + '.html');
  writeFileSync(f, html);
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--window-size=1080,${H}`, '--virtual-time-budget=4000',
    `--screenshot=${resolve(out, base + '.png')}`, 'file:///' + resolve(f).replace(/\\/g, '/')], { stdio: 'ignore' });
};

const tagsFor = (p) => {
  const c = (p.category?.name || '').replace(/[^A-Za-z0-9]/g, '');
  return ['#ApniKhareedari', '#OnlineShoppingPakistan', '#CashOnDelivery', '#NewArrival', c && `#${c}`, '#Pakistan'].filter(Boolean).join(' ');
};
let md = '# Auto posts – newest products\n\nSquare = Facebook / Instagram feed. Story = TikTok / Reels / Stories.\nFacebook links are clickable; Instagram & TikTok captions say "link in bio".\n\n';
let i = 0;
for (const p of picks) {
  i++;
  const name = shortName(p.name);
  const imgUrl = p.images?.[0]?.url || p.primary_image_url;
  let dataUrl;
  try {
    const r = await fetch(imgUrl);
    dataUrl = `data:${r.headers.get('content-type')};base64,${Buffer.from(await r.arrayBuffer()).toString('base64')}`;
  } catch { console.log('skip (image)', p.slug); continue; }
  const n = String(i + SKIP).padStart(2, '0');
  const base = `${n}-${p.slug.slice(0, 40)}`;
  shot(page(1080, p, dataUrl, name), base + '-square', 1080);
  shot(page(1920, p, dataUrl, name), base + '-story', 1920);
  const link = `https://apnikhareedari.pk/products/${p.slug}`;
  const line = `🆕 ${clean(p.name)}\n💰 Rs. ${num(p.current_price)}${p.is_on_sale && p.price > p.current_price ? ` (was Rs. ${num(p.price)})` : ''}\n🚚 Cash on Delivery all over Pakistan`;
  md += `## ${n}. ${name}\nImages: \`${base}-square.png\`, \`${base}-story.png\`\n\n**Facebook**\n\`\`\`\n${line}\n\n🛒 Order: ${link}?utm_source=facebook&utm_medium=post&utm_campaign=new-arrivals\n\n${tagsFor(p)}\n\`\`\`\n**Instagram**\n\`\`\`\n${line}\n\n🛒 Order at apnikhareedari.pk – link in bio!\n\n${tagsFor(p)}\n\`\`\`\n**TikTok**\n\`\`\`\n${clean(p.name)} – Rs. ${num(p.current_price)} 🔥 Cash on Delivery all Pakistan 🇵🇰 Link in bio! ${tagsFor(p)} #fyp #foryou\n\`\`\`\n\n`;
  console.log('made', n, name, 'Rs', num(p.current_price));
}
writeFileSync(join(out, 'captions.md'), md);
console.log('done', picks.length);
