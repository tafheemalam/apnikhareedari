import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  fetchSettings,
  fetchCategories,
  flattenCategories,
  fetchHomeData,
  fetchShopListingData,
  fetchCategoryListingData,
  fetchAllProductSlugs,
  fetchAllProductDetails,
  fetchBlogListingData,
  fetchAllBlogSlugs,
  fetchAllBlogPostDetails,
} from './fetch-build-data.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(__dirname, '..', 'dist');
const ssrEntry = path.join(__dirname, '..', 'dist-ssr', 'entry-ssr.js');

// Matches the <title>/<meta>/<link rel="canonical"> tags Seo/Helmet renders
// inline (see entry-ssr.jsx) so they can be moved into <head> and stripped
// out of the body.
const headTagPattern = /<title>.*?<\/title>|<meta[^>]*\/>|<link rel="canonical"[^>]*\/>/gs;

async function main() {
  const { STATIC_PAGES, renderStaticPage, renderPage, Home, ProductListing, ProductDetails, Blog, BlogPost } = await import(
    pathToFileURL(ssrEntry).href
  );

  const settings = await fetchSettings();
  const categories = await fetchCategories();
  const template = await readFile(path.join(distDir, 'index.html'), 'utf-8');

  // Pristine copy of the Vite-built shell, saved before Home's writePage()
  // below overwrites dist/index.html with homepage-specific content. nginx
  // falls back to this (not index.html) for any /categories/* or /products/*
  // URL whose own prerendered file doesn't exist yet (new, not yet rebuilt)
  // or no longer exists (deleted/renamed) — otherwise those URLs would
  // inherit the homepage's <title>/canonical/JSON-LD, which misleads
  // crawlers into treating them as homepage duplicates instead of letting
  // the client-rendered app show real content or a proper not-found state.
  await writeFile(path.join(distDir, 'app-shell.html'), template, 'utf-8');

  // Every page embeds `site` (categories/settings, the same data SiteContext
  // otherwise re-fetches client-side on every single page) plus an optional
  // `page` payload for the 4 routes that also prerender their own data. The
  // client reads this once per hard load instead of discarding it and
  // re-fetching — see src/utils/prerenderedData.js for why: that round trip
  // was exactly why the homepage scored 54 on mobile Lighthouse (7.1s LCP,
  // 0.583 CLS from the nav/category grid popping in late).
  async function writePage(routePath, rawHtml, pageData) {
    const headTags = rawHtml.match(headTagPattern) || [];
    const bodyHtml = rawHtml.replace(headTagPattern, '');

    let page = template.replace('<div id="root"></div>', `<div id="root">${bodyHtml}</div>`);
    if (headTags.length) {
      page = page.replace(/<title>.*?<\/title>/s, headTags.join('\n    '));
    }

    const embedded = { site: { categories, settings }, page: pageData };
    // The `<` escape keeps a literal "</script>" inside the JSON from closing
    // the tag early.
    const json = JSON.stringify(embedded).replace(/</g, '\\u003c');
    const script = `<script id="__PRERENDERED_DATA__" type="application/json">${json}</script>`;
    page = page.replace('</body>', `${script}\n  </body>`);

    const outDir = path.join(distDir, routePath.replace(/^\//, ''));
    await mkdir(outDir, { recursive: true });
    await writeFile(path.join(outDir, 'index.html'), page, 'utf-8');
    console.log(`Prerendered ${routePath} -> ${path.relative(distDir, path.join(outDir, 'index.html'))}`);
  }

  // The 3 purely-static pages (no fetched data, no route params).
  for (const routePath of Object.keys(STATIC_PAGES)) {
    const rawHtml = renderStaticPage(routePath, settings, categories);
    await writePage(routePath, rawHtml);
  }

  // Home — this overwrites dist/index.html, intentionally: `template` already
  // contains every script/stylesheet tag Vite injected, so the result is both
  // a data-filled page for crawlers AND a working SPA shell for the client
  // bundle to boot from, same as the static pages above.
  const homeData = await fetchHomeData();
  if (homeData) {
    const rawHtml = renderPage({
      routePattern: '/',
      routeLocation: '/',
      Component: Home,
      componentProps: { initialData: homeData },
      categories,
      settings,
    });
    await writePage('/', rawHtml, { route: 'home', data: homeData });
  }

  // Shop (all products, unfiltered first page).
  const shopData = await fetchShopListingData();
  if (shopData) {
    const rawHtml = renderPage({
      routePattern: '/shop',
      routeLocation: '/shop',
      Component: ProductListing,
      componentProps: { mode: 'shop', initialData: shopData },
      categories,
      settings,
    });
    await writePage('/shop', rawHtml, { route: 'shop', data: shopData });
  }

  // Every category (root and nested), unfiltered first page.
  for (const cat of flattenCategories(categories)) {
    const data = await fetchCategoryListingData(cat.slug);
    if (!data) continue;
    const rawHtml = renderPage({
      routePattern: '/categories/:categorySlug',
      routeLocation: `/categories/${cat.slug}`,
      Component: ProductListing,
      componentProps: { mode: 'category', initialData: data },
      categories,
      settings,
    });
    await writePage(`/categories/${cat.slug}`, rawHtml, { route: 'category', data });
  }

  // Every active product.
  const slugs = await fetchAllProductSlugs();
  const products = await fetchAllProductDetails(slugs, { concurrency: 3 });
  for (const product of products) {
    const rawHtml = renderPage({
      routePattern: '/products/:slug',
      routeLocation: `/products/${product.slug}`,
      Component: ProductDetails,
      componentProps: { initialData: product },
      categories,
      settings,
    });
    await writePage(`/products/${product.slug}`, rawHtml, { route: 'product', data: product });
  }

  // Blog listing (unfiltered first page).
  const blogData = await fetchBlogListingData();
  if (blogData) {
    const rawHtml = renderPage({
      routePattern: '/blog',
      routeLocation: '/blog',
      Component: Blog,
      componentProps: { initialData: blogData },
      categories,
      settings,
    });
    await writePage('/blog', rawHtml, { route: 'blog', data: blogData });
  }

  // Every published blog post.
  const blogSlugs = await fetchAllBlogSlugs();
  const blogPosts = await fetchAllBlogPostDetails(blogSlugs, { concurrency: 3 });
  for (const post of blogPosts) {
    const rawHtml = renderPage({
      routePattern: '/blog/:slug',
      routeLocation: `/blog/${post.slug}`,
      Component: BlogPost,
      componentProps: { initialData: post },
      categories,
      settings,
    });
    await writePage(`/blog/${post.slug}`, rawHtml, { route: 'blogPost', data: post });
  }
}

main().catch((err) => {
  console.error('Prerender failed:', err);
  process.exit(1);
});
