// The prerender build embeds a single <script id="__PRERENDERED_DATA__"> JSON
// payload in whichever page was statically generated for this exact URL (see
// scripts/prerender.mjs): `site` (categories/settings, needed on every page)
// and an optional `page` (route-specific data for Home/Shop/Category/Product).
//
// Real browsers normally throw all of that away and re-fetch everything from
// scratch on mount, which is what made the Lighthouse mobile Performance
// score for "/" only 54 (7.1s LCP, 0.583 CLS) — the hero banner, product
// rows, and even the "Shop by Category" grid sat behind a loading
// state/skeleton until client-side API round trips finished, even though the
// real data was already sitting in the HTML that was just downloaded.
//
// Reading it back here lets the page and SiteContext seed their initial
// state instantly instead of flashing a skeleton. Each half is consumed
// exactly once per hard page load — a later client-side navigation has no
// corresponding `page` payload for the new URL (SiteContext's `site` data
// doesn't need re-consuming since it's sitewide and doesn't change per
// route), so navigation correctly falls back to a live fetch where needed.
let payload;
let siteConsumed = false;
let pageConsumed = false;

function readPayload() {
  if (payload !== undefined) return payload;
  const el = typeof document !== 'undefined' && document.getElementById('__PRERENDERED_DATA__');
  if (!el) {
    payload = null;
    return payload;
  }
  try {
    payload = JSON.parse(el.textContent);
  } catch {
    payload = null;
  }
  return payload;
}

export function consumeSitePrerenderedData() {
  if (siteConsumed) return undefined;
  siteConsumed = true;
  return readPayload()?.site;
}

export function consumePrerenderedData(route) {
  if (pageConsumed) return undefined;
  pageConsumed = true;
  const page = readPayload()?.page;
  if (!page || page.route !== route) return undefined;
  return page.data;
}
