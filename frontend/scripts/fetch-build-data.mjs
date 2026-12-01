const API_BASE = 'https://apnikhareedari.pk/api';

export async function fetchSettings() {
  try {
    const res = await fetch(`${API_BASE}/settings/public`);
    const json = await res.json();
    return json.data || {};
  } catch {
    // Build-time network failure shouldn't break the whole deploy — fall back
    // to an empty object; prerendered pages still render, just without store details.
    return {};
  }
}

export async function fetchCategories() {
  try {
    const res = await fetch(`${API_BASE}/categories`);
    const json = await res.json();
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
    const [featured, newArrivals, bestSellers, onSale, banners] = await Promise.all([
      fetchProducts({ featured: 1, per_page: 10 }),
      fetchProducts({ new_arrival: 1, per_page: 10 }),
      fetchProducts({ best_seller: 1, per_page: 10 }),
      fetchProducts({ on_sale: 1, per_page: 10 }),
      fetchBanners(),
    ]);
    return {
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
    const res = await fetch(`${API_BASE}/products/${slug}`);
    const json = await res.json();
    return json.data;
  } catch (err) {
    console.warn(`Skipping product "${slug}": ${err.message}`);
    return null;
  }
}

export async function fetchAllProductDetails(slugs, { concurrency = 5 } = {}) {
  const results = new Array(slugs.length);
  let cursor = 0;

  async function worker() {
    while (cursor < slugs.length) {
      const i = cursor++;
      results[i] = await fetchProductDetail(slugs[i]);
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, slugs.length) }, worker));
  return results.filter(Boolean);
}

async function fetchProducts(params) {
  const query = new URLSearchParams(params).toString();
  const res = await fetch(`${API_BASE}/products?${query}`);
  const json = await res.json();
  return json.data;
}

async function fetchBanners() {
  const res = await fetch(`${API_BASE}/banners`);
  const json = await res.json();
  return json.data;
}
