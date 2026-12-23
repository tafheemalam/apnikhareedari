// Writes ready-to-paste Facebook + Instagram captions (with tracked links) to out/captions.md
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const specs = JSON.parse(readFileSync(join(here, 'products.json'), 'utf8'));
const rs = (n) => 'Rs. ' + Number(n).toLocaleString('en-US', { maximumFractionDigits: 0 });
let md = '# Facebook & Instagram captions\n\nFacebook: paste the caption (link is clickable). Instagram: paste the caption (link text is not clickable, so it says "link in bio" / use a Story link sticker).\n\n';
for (const s of specs) {
  const p = (await (await fetch(`https://apnikhareedari.pk/api/products/${s.slug}`)).json()).data;
  const link = (src, medium) => `https://apnikhareedari.pk/products/${s.slug}?utm_source=${src}&utm_medium=${medium}&utm_campaign=${s.slug}`;
  const onSale = p.is_on_sale && Number(p.price) > Number(p.current_price);
  const lines = (cta) => [
    `🛍️ ${s.headline} – ${s.tagline}`,
    '',
    ...s.badges.map(([i, t]) => `${i} ${t}`),
    '',
    `💰 ${rs(p.current_price)} only${onSale ? ` (was ${rs(p.price)})` : ''}`,
    '🚚 Cash on Delivery all over Pakistan',
    '',
    cta,
  ].join('\n');
  const tags = '#apnikhareedari #pakistan #cashondelivery #onlineshoppingpakistan ' + s.ideal.map((x) => '#' + x.toLowerCase().replace(/[^a-z]/g, '')).join(' ');
  md += `---\n\n## ${s.headline}  (image: out/${s.slug}.png)\n\n### Both (one post for Facebook + Instagram)\n\n\`\`\`\n${lines(`👉 Order: apnikhareedari.pk/products/${s.slug}\n   (Instagram: link in bio)`)}\n\n${tags}\n\`\`\`\n\n### Facebook\n\n\`\`\`\n${lines(`👉 Order now: ${link('facebook', 'post')}`)}\n\n${tags}\n\`\`\`\n\n### Instagram\n\n\`\`\`\n${lines('👉 Link in bio – tap "ApniKhareedari" and search this product\n   (or tap the link sticker on our Story)')}\n\n${tags}\n\`\`\`\n\nStory link sticker URL: ${link('instagram', 'story')}\n\n`;
}
writeFileSync(join(here, 'out', 'captions.md'), md);
console.log('written');
