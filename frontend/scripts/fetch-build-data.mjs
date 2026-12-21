const API_BASE = 'https://apnikhareedari.pk/api';

// The backend throttles every api/* route to 120 req/min per IP (see
// backend/app/Providers/AppServiceProvider.php). A full prerender burst
// (200+ product detail fetches, dozens of category listings) can exceed that
// in well under a minute. Laravel's 429 response is valid JSON with no
// `data` field — not a thrown error — so without this wrapper, a throttled
// request silently produced `undefined` and got dropped with zero warning
// anywhere (this is exactly how 85 of 202 products vanished from a build
// without a single log line about it). Every build-time API call goes
// through this so a 429 is retried with backoff (honoring `Retry-After`
// when present) instead of silently vanishing.
async function apiFetch(url, { retries = 7, baseDelayMs = 1000 } = {}) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const res = await fetch(url);
    if (res.status === 429) {
      if (attempt === retries) {
        throw new Error(`Rate limited after ${retries} retries: ${url}`);
      }
      const retryAfter = Number(res.headers.get('retry-after'));
      // Jitter so concurrent workers that got throttled together don't all
      // retry in lockstep and immediately re-trip the same rate-limit window.
      const jitter = 0.75 + Math.random() * 0.5;
      const delay = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : baseDelayMs * 2 ** attempt * jitter;
      await new Promise((r) => setTimeout(r, delay));
      continue;
    }
    const json = await res.json();
    if (json.success === false) {
      throw new Error(`API error for ${url}: ${json.message || 'unknown'}`);
    }
    return json;
  }
}

export async function fetchSettings() {
  try {
    const json = await apiFetch(`${API_BASE}/settings/public`);
    return json.data || {};
  } catch (err) {
    // Build-time network failure shouldn't break the whole deploy — fall back
    // to an empty object; prerendered pages still render, just without store details.
    console.warn('Failed to fetch settings:', err.message);
    return {};
  }
}

export async function fetchCategories() {
  try {
    const json = await apiFetch(`${API_BASE}/categories`);
    return json.data || [];
  } catch (err) {
    console.warn('Failed to fetch categories:', err.message);
    return [];
  }
}

// The sitemap prerenders every active category regardless of depth, not just
// roots, so this walks `children` to match that scope.
export function flattenCategories(categories) {
  const flat = [];
  for (const cat of categories) {
    flat.push({ slug: cat.slug, name: cat.name });
    if (cat.children?.length) flat.push(...flattenCategories(cat.children));
  }
  return flat;
}

export async function fetchHomeData() {
  try {
    const [justLanded, featured, newArrivals, bestSellers, onSale, banners] = await Promise.all([
      fetchProducts({ per_page: 8 }),
      fetchProducts({ featured: 1, per_page: 10 }),
      fetchProducts({ new_arrival: 1, per_page: 10 }),
      fetchProducts({ best_seller: 1, per_page: 10 }),
      fetchProducts({ on_sale: 1, per_page: 10 }),
      fetchBanners(),
    ]);
    return {
      justLanded: justLanded.data,
      featured: featured.data,
      newArrivals: newArrivals.data,
      bestSellers: bestSellers.data,
      onSale: onSale.data,
      banners,
      loading: false,
    };
  } catch (err) {
    console.warn('Failed to fetch homepage data, skipping prerender of /:', err.message);
    return null;
  }
}

export async function fetchShopListingData() {
  try {
    return await fetchProducts({ per_page: 20 });
  } catch (err) {
    console.warn('Failed to fetch shop listing data, skipping prerender of /shop:', err.message);
    return null;
  }
}

export async function fetchCategoryListingData(slug) {
  try {
    return await fetchProducts({ category_slug: slug, per_page: 20 });
  } catch (err) {
    console.warn(`Failed to fetch listing data for category "${slug}", skipping its prerender:`, err.message);
    return null;
  }
}

export async function fetchAllProductSlugs() {
  const slugs = [];
  let page = 1;
  try {
    while (true) {
      const result = await fetchProducts({ per_page: 100, page });
      slugs.push(...result.data.map((p) => p.slug));
      if (page >= result.last_page) break;
      page += 1;
    }
  } catch (err) {
    console.warn(`Failed to fetch product slugs past page ${page}, prerendering only the ${slugs.length} collected so far:`, err.message);
  }
  return slugs;
}

export async function fetchProductDetail(slug) {
  try {
    const json = await apiFetch(`${API_BASE}/products/${slug}`);
    return json.data;
  } catch (err) {
    console.warn(`Skipping product "${slug}": ${err.message}`);
    return null;
  }
}

export async function fetchAllProductDetails(slugs, { concurrency = 3 } = {}) {
  const results = new Array(slugs.length);
  let cursor = 0;

  async function worker() {
    while (cursor < slugs.length) {
      const i = cursor++;
      results[i] = await fetchProductDetail(slugs[i]);
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, slugs.length) }, worker));
  const products = results.filter(Boolean);
  const skipped = slugs.length - products.length;
  if (skipped > 0) {
    console.warn(`${skipped} of ${slugs.length} products were skipped (see warnings above) — their prerendered pages were NOT updated/created this build.`);
  }
  return products;
}

async function fetchProducts(params) {
  const query = new URLSearchParams(params).toString();
  const json = await apiFetch(`${API_BASE}/products?${query}`);
  return json.data;
}

async function fetchBanners() {
  const json = await apiFetch(`${API_BASE}/banners`);
  return json.data;
}

export async function fetchBlogListingData() {
  try {
    return await fetchBlogPosts({ per_page: 20 });
  } catch (err) {
    console.warn('Failed to fetch blog listing data, skipping prerender of /blog:', err.message);
    return null;
  }
}

export async function fetchAllBlogSlugs() {
  const slugs = [];
  let page = 1;
  try {
    while (true) {
      const result = await fetchBlogPosts({ per_page: 100, page });
      slugs.push(...result.data.map((p) => p.slug));
      if (page >= result.last_page) break;
      page += 1;
    }
  } catch (err) {
    console.warn(`Failed to fetch blog post slugs past page ${page}, prerendering only the ${slugs.length} collected so far:`, err.message);
  }
  return slugs;
}

export async function fetchBlogPostDetail(slug) {
  try {
    const json = await apiFetch(`${API_BASE}/blog/${slug}`);
    return json.data;
  } catch (err) {
    console.warn(`Skipping blog post "${slug}": ${err.message}`);
    return null;
  }
}

export async function fetchAllBlogPostDetails(slugs, { concurrency = 3 } = {}) {
  const results = new Array(slugs.length);
  let cursor = 0;

  async function worker() {
    while (cursor < slugs.length) {
      const i = cursor++;
      results[i] = await fetchBlogPostDetail(slugs[i]);
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, slugs.length) }, worker));
  const posts = results.filter(Boolean);
  const skipped = slugs.length - posts.length;
  if (skipped > 0) {
    console.warn(`${skipped} of ${slugs.length} blog posts were skipped (see warnings above) — their prerendered pages were NOT updated/created this build.`);
  }
  return posts;
}

async function fetchBlogPosts(params) {
  const query = new URLSearchParams(params).toString();
  const json = await apiFetch(`${API_BASE}/blog?${query}`);
  return json.data;
}
