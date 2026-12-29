// 1080x1080 size-chart post. Usage: node generate-sizechart.mjs [spec.json]  (default sizechart.json -> out/size-chart.png)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'out');
mkdirSync(out, { recursive: true });
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const d = JSON.parse(readFileSync(join(here, process.argv[2] || 'sizechart.json'), 'utf8'));

const shirt = `<svg viewBox="0 0 400 420" overflow="visible" width="340" height="357">
<path d="M130 20 L20 90 L60 160 L100 138 L100 400 L300 400 L300 138 L340 160 L380 90 L270 20 Q200 70 130 20Z" fill="#e6f4ea" stroke="#14532d" stroke-width="6" stroke-linejoin="round"/>
<g stroke="#e11d48" stroke-width="5" fill="#e11d48"><line x1="100" y1="215" x2="300" y2="215"/><polygon points="100,215 118,205 118,225"/><polygon points="300,215 282,205 282,225"/>
<line x1="345" y1="20" x2="345" y2="400"/><polygon points="345,20 335,38 355,38"/><polygon points="345,400 335,382 355,382"/></g>
<text x="200" y="200" text-anchor="middle" font-size="30" font-weight="800" fill="#e11d48" font-family="Segoe UI">CHEST</text>
<text x="374" y="215" text-anchor="middle" font-size="26" font-weight="800" fill="#e11d48" font-family="Segoe UI" transform="rotate(-90 374 215)">LENGTH</text></svg>`;

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}
body{width:1080px;height:1080px;position:relative;overflow:hidden;font-family:'Segoe UI',Arial,sans-serif;background:linear-gradient(135deg,#fdf3e1,#e6f4ea)}
h1{position:absolute;left:0;right:0;top:48px;text-align:center;font-size:96px;font-weight:900;color:#c81e3a;text-shadow:3px 3px 0 #fff;letter-spacing:-1px}
.sub{position:absolute;left:50%;transform:translateX(-50%);top:168px;background:#ffd23f;color:#3b2a00;font-weight:800;font-size:32px;padding:8px 30px;border-radius:14px;white-space:nowrap}
.tbl{position:absolute;left:50px;top:280px;width:620px;border-collapse:separate;border-spacing:0 14px;text-align:center}
.tbl th{background:#14532d;color:#fff;font-size:30px;padding:16px 8px}
.tbl th:first-child{border-radius:20px 0 0 20px}.tbl th:last-child{border-radius:0 20px 20px 0}
.tbl td{background:#fff;font-size:42px;font-weight:800;color:#14352a;padding:38px 8px;box-shadow:0 6px 16px rgba(20,53,42,.15)}
.tbl td:first-child{background:#000;color:#fff;border-radius:20px 0 0 20px;font-size:32px}
.tbl td:last-child{border-radius:0 20px 20px 0}
.tbl small{display:block;font-size:22px;color:#ffd23f;font-weight:700}
.shirt{position:absolute;right:28px;top:330px}
.note{position:absolute;left:56px;top:870px;width:968px;text-align:center;font-size:30px;font-weight:700;color:#14352a}.chips{position:absolute;left:40px;right:40px;top:866px;display:flex;justify-content:center;gap:16px}.chips span{background:#fff;border:3px solid #14532d;color:#14532d;font-weight:800;font-size:28px;padding:8px 24px;border-radius:30px}
.cod{position:absolute;left:0;right:0;bottom:0;height:96px;background:#14532d;color:#fff;display:flex;align-items:center;justify-content:space-between;padding:0 56px}
.cod .l{font-size:34px;font-weight:900}.cod .l em{font-style:normal;color:#ffd23f}
.cod .r{font-size:30px;font-weight:800;background:#fff;color:#14532d;padding:10px 26px;border-radius:40px}
</style></head><body>
<h1>${d.title}</h1><div class="sub">${d.subtitle}</div>
<table class="tbl"><tr><th>Size</th><th>Chest</th><th>Length</th></tr>
${d.rows.map(([n, s, c, l]) => `<tr><td>${n}<small>${s}</small></td><td>${c}</td><td>${l}</td></tr>`).join('')}</table>
<div class="shirt">${shirt}</div>
${d.chips ? `<div class="chips">${d.chips.map((c) => `<span>${c}</span>`).join('')}</div>` : '<div class="note">Not sure? Choose the larger size for a relaxed fit.</div>'}
<div class="cod"><div class="l">Cash on Delivery <em>•</em> All Pakistan</div><div class="r">apnikhareedari.pk</div></div>
</body></html>`;
writeFileSync(join(out, `${d.out || 'size-chart'}.html`), html);
execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--window-size=1080,1080', '--virtual-time-budget=3000',
  `--screenshot=${resolve(out, `${d.out || 'size-chart'}.png`)}`, 'file:///' + resolve(out, `${d.out || 'size-chart'}.html`).replace(/\\/g, '/')], { stdio: 'ignore' });
console.log('done');
