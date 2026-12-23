// Generates 1080x1080 Facebook/Instagram promo posts from live product data.
// Usage: node generate.mjs [slug ...]   (no args = every product in products.json)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'out');
mkdirSync(out, { recursive: true });
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const API = 'https://apnikhareedari.pk/api';
const rs = (n) => 'Rs. ' + Number(n).toLocaleString('en-US', { maximumFractionDigits: 0 });
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

const specs = JSON.parse(readFileSync(join(here, 'products.json'), 'utf8'));
const wanted = process.argv.slice(2);

for (const spec of specs.filter((s) => !wanted.length || wanted.includes(s.slug))) {
  const res = await fetch(`${API}/products/${spec.slug}`);
  const p = (await res.json()).data;
  const img = await fetch(p.images?.[0]?.url || p.primary_image_url);
  const dataUrl = `data:${img.headers.get('content-type')};base64,${Buffer.from(await img.arrayBuffer()).toString('base64')}`;
  const onSale = p.is_on_sale && Number(p.price) > Number(p.current_price);
  const off = onSale ? Math.round(((p.price - p.current_price) / p.price) * 100) : 0;

  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
  *{box-sizing:border-box;margin:0}
  body{width:1080px;height:1080px;font-family:'Segoe UI',Arial,sans-serif;background:linear-gradient(135deg,#fdf3e1 0%,#e6f4ea 100%);position:relative;overflow:hidden}
  .blob{position:absolute;border-radius:50%;opacity:.5}
  h1{position:absolute;left:56px;top:44px;width:640px;font-size:74px;line-height:1.02;font-weight:900;color:#14352a;letter-spacing:-1px}
  .tag{position:absolute;left:56px;top:${spec.headline.length>24?235:225}px;background:#ffd23f;color:#3b2a00;font-weight:800;font-size:30px;padding:12px 26px;border-radius:14px;box-shadow:0 4px 0 #d4a900;max-width:640px}
  .photo{position:absolute;left:56px;top:330px;width:620px;height:480px;background:#fff;border-radius:36px;box-shadow:0 20px 50px rgba(20,53,42,.2);display:flex;align-items:center;justify-content:center;overflow:hidden}
  .photo img{max-width:100%;max-height:100%;object-fit:contain}
  .badges{position:absolute;right:50px;top:36px;display:flex;flex-direction:column;gap:14px;align-items:center}
  .b{width:166px;height:166px;border-radius:50%;background:#14532d;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;font-weight:800;font-size:19px;line-height:1.1;padding:8px;box-shadow:0 8px 20px rgba(0,0,0,.25);border:6px solid #fff}
  .b i{font-style:normal;font-size:46px;margin-bottom:4px}
  .price{position:absolute;right:48px;top:${60+4*0}px;display:none}
  .pricebox{position:absolute;left:690px;top:${p.name?880:880}px}
  .ideal{position:absolute;left:56px;top:826px;display:flex;gap:10px;flex-wrap:wrap;width:640px}
  .ideal span{background:#fff;border:3px solid #14532d;color:#14532d;font-weight:800;font-size:21px;padding:5px 16px;border-radius:30px}
  .ideal b{width:100%;font-size:26px;color:#14352a;font-weight:900}
  .pr{position:absolute;right:46px;top:770px;width:300px;background:#e11d48;color:#fff;border-radius:26px;padding:16px 10px;text-align:center;box-shadow:0 10px 24px rgba(225,29,72,.4);transform:rotate(-3deg)}
  .pr .now{font-size:60px;font-weight:900;line-height:1}
  .pr .was{font-size:26px;text-decoration:line-through;opacity:.85;margin-top:4px}
  .pr .off{display:inline-block;background:#ffd23f;color:#3b2a00;font-weight:900;font-size:24px;padding:2px 14px;border-radius:12px;margin-top:6px}
  .cod{position:absolute;left:0;right:0;bottom:0;height:96px;background:#14532d;color:#fff;display:flex;align-items:center;justify-content:space-between;padding:0 56px}
  .cod .l{font-size:34px;font-weight:900}
  .cod .l em{font-style:normal;color:#ffd23f}
  .cod .r{font-size:30px;font-weight:800;background:#fff;color:#14532d;padding:10px 26px;border-radius:40px}
  </style></head><body>
  <div class="blob" style="width:420px;height:420px;background:#ffe3a3;left:-120px;top:-120px"></div>
  <div class="blob" style="width:520px;height:520px;background:#bfe6c8;right:-180px;bottom:80px"></div>
  <h1>${esc(spec.headline)}</h1>
  <div class="tag">${esc(spec.tagline)}</div>
  <div class="photo"><img src="${dataUrl}"></div>
  <div class="badges">${spec.badges.map(([i, t]) => `<div class="b"><i>${i}</i>${esc(t)}</div>`).join('')}</div>
  <div class="ideal"><b>${esc(spec.footer)}</b>${spec.ideal.map((x) => `<span>${esc(x)}</span>`).join('')}</div>
  <div class="pr"><div class="now">${rs(p.current_price)}</div>${onSale ? `<div class="was">${rs(p.price)}</div><div class="off">${off}% OFF</div>` : '<div class="off">BEST PRICE</div>'}</div>
  <div class="cod"><div class="l">Cash on Delivery <em>•</em> All Pakistan</div><div class="r">apnikhareedari.pk</div></div>
  </body></html>`;

  const htmlPath = join(out, `${spec.slug}.html`);
  const pngPath = join(out, `${spec.slug}.png`);
  writeFileSync(htmlPath, html);
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--window-size=1080,1080',
    '--virtual-time-budget=4000', `--screenshot=${resolve(pngPath)}`, 'file:///' + resolve(htmlPath).replace(/\\/g, '/')], { stdio: 'ignore' });
  console.log('made', pngPath);
}
