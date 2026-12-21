import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import * as catalogService from '../services/catalogService';
import ProductCard from '../components/ProductCard';
import HeroSlider from '../components/HeroSlider';
import Seo, { SITE_URL } from '../components/common/Seo';
import { useSite } from '../context/SiteContext';
import { consumePrerenderedData } from '../utils/prerenderedData';

const SOCIAL_KEYS = ['social.facebook', 'social.instagram', 'social.tiktok', 'social.youtube'];

const CATEGORY_ICONS = {
  'auto-bike': '🚗',
  'electronics': '🔌',
  'fashion': '👗',
  'home': '🏠',
  'kids-items': '🧸',
  'kitchen': '🍳',
  'medical': '💊',
  'personal-care': '🧴',
  'personalized-zone': '🎁',
};

function categoryIcon(cat) {
  return CATEGORY_ICONS[cat.slug] || '🛍️';
}

function categoryItemCount(cat) {
  const childCount = (cat.children || []).reduce((sum, child) => sum + (child.products_count || 0), 0);
  return (cat.products_count || 0) + childCount;
}

function ProductCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="aspect-square w-full animate-pulse bg-slate-100" />
      <div className="flex flex-col gap-2 p-3">
        <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
        <div className="h-4 w-2/3 animate-pulse rounded bg-slate-100" />
      </div>
    </div>
  );
}

// Renders the same <section> whether data is still loading or already in,
// so the browser never has to tear down and recreate this element — only
// its grid children change, which is what keeps this off the CLS report
// (a full element swap gets penalized as a layout shift even when the two
// versions are the same height; morphing one persistent node's children
// doesn't).
function ProductRow({ title, products, viewAllHref, loading }) {
  if (!loading && !products.length) return null;
  return (
    <section className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-4 flex items-center justify-between">
        {loading ? (
          <div className="h-6 w-40 animate-pulse rounded bg-slate-200" />
        ) : (
          <h2 className="text-xl font-bold text-slate-900">{title}</h2>
        )}
        {!loading && viewAllHref && (
          <Link to={viewAllHref} className="text-sm font-semibold text-emerald-700 hover:underline">
            View all →
          </Link>
        )}
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {loading
          ? Array.from({ length: 10 }).map((_, i) => <ProductCardSkeleton key={i} />)
          : products.map((p, i) => (
              // Keyed by position (not p.id) to match the skeleton cards' keys,
              // so React updates the existing grid-slot DOM nodes in place on
              // the loading->loaded transition instead of destroying and
              // recreating all 10 at once — the latter was the actual cause
              // of a large CLS hit even with the skeleton sized correctly.
              <ProductCard key={i} product={p} />
            ))}
      </div>
    </section>
  );
}

// Auto-advancing product slider: swipe on touch screens, arrow buttons on
// desktop. Pauses while hovered/touched; scrolls back to the start at the end.
function ProductSlider({ products }) {
  const trackRef = useRef(null);
  const pausedRef = useRef(false);

  function slide(direction) {
    const el = trackRef.current;
    if (!el) return;
    const step = el.firstElementChild ? el.firstElementChild.offsetWidth + 12 : el.clientWidth / 2;
    const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
    if (direction > 0 && atEnd) el.scrollTo({ left: 0, behavior: 'smooth' });
    else if (direction < 0 && el.scrollLeft <= 4) el.scrollTo({ left: el.scrollWidth, behavior: 'smooth' });
    else el.scrollBy({ left: direction * step, behavior: 'smooth' });
  }

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const timer = setInterval(() => {
      if (!pausedRef.current) slide(1);
    }, 3500);
    return () => clearInterval(timer);
  }, []);

  const arrow =
    'absolute top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white text-lg font-bold text-slate-700 shadow-md hover:bg-emerald-600 hover:text-white sm:flex';

  return (
    <div
      className="relative"
      onMouseEnter={() => (pausedRef.current = true)}
      onMouseLeave={() => (pausedRef.current = false)}
      onTouchStart={() => (pausedRef.current = true)}
      onTouchEnd={() => setTimeout(() => (pausedRef.current = false), 4000)}
    >
      <button type="button" aria-label="Previous products" onClick={() => slide(-1)} className={`${arrow} -left-3`}>
        ‹
      </button>
      <div ref={trackRef} className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth">
        {products.map((p) => (
          <div key={p.id} className="w-40 shrink-0 snap-start sm:w-48">
            <ProductCard product={p} />
          </div>
        ))}
      </div>
      <button type="button" aria-label="Next products" onClick={() => slide(1)} className={`${arrow} -right-3`}>
        ›
      </button>
    </div>
  );
}

export default function Home({ initialData } = {}) {
  const { categories, settings } = useSite();
  // On a hard page load, the server already embedded this exact data in the
  // HTML (see scripts/prerender.mjs) — reusing it here is what lets the real
  // browser paint the hero banner and product rows immediately instead of
  // showing a loading skeleton and re-fetching, which is what the mobile
  // Lighthouse report flagged (54 performance, 7.1s LCP, 0.583 CLS).
  const seed = initialData ?? consumePrerenderedData('home');
  const [state, setState] = useState(
    seed
      ? {
          justLanded: seed.justLanded ?? [],
          featured: seed.featured,
          newArrivals: seed.newArrivals,
          bestSellers: seed.bestSellers,
          onSale: seed.onSale,
          loading: false,
        }
      : { justLanded: [], featured: [], newArrivals: [], bestSellers: [], onSale: [], loading: true },
  );
  const [banners, setBanners] = useState(seed ? seed.banners : []);
  const [bannersLoaded, setBannersLoaded] = useState(!!seed);

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'OnlineStore',
      name: 'ApniKhareedari',
      url: SITE_URL,
      logo: `${SITE_URL}/android-chrome-512x512.png`,
      sameAs: SOCIAL_KEYS.map((key) => settings[key]).filter((url) => url && /^https?:\/\//i.test(url)),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'ApniKhareedari',
      url: SITE_URL,
      potentialAction: {
        '@type': 'SearchAction',
        target: `${SITE_URL}/search?search={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
  ];

  useEffect(() => {
    // Runs even when seeded: the prerendered rows are a deploy-time snapshot, so
    // this quietly swaps in live products/prices once they arrive.
    async function load() {
      try {
        const [justLanded, featured, newArrivals, bestSellers, onSale] = await Promise.all([
          catalogService.getProducts({ per_page: 8 }),
          catalogService.getProducts({ featured: 1, per_page: 10 }),
          catalogService.getProducts({ new_arrival: 1, per_page: 10 }),
          catalogService.getProducts({ best_seller: 1, per_page: 10 }),
          catalogService.getProducts({ on_sale: 1, per_page: 10 }),
        ]);
        setState({
          justLanded: justLanded.data,
          featured: featured.data,
          newArrivals: newArrivals.data,
          bestSellers: bestSellers.data,
          onSale: onSale.data,
          loading: false,
        });
      } catch {
        setState((s) => ({ ...s, loading: false }));
      }
    }
    load();
    catalogService
      .getBanners()
      .then(setBanners)
      .catch((err) => console.error('Failed to load homepage banners:', err))
      .finally(() => setBannersLoaded(true));
  }, []);

  return (
    <div>
      <Seo path="/" jsonLd={jsonLd} />
      <h1 className="sr-only">ApniKhareedari — Online Shopping in Pakistan with Cash on Delivery</h1>
      {banners.length > 0 ? (
        <div className="mx-auto max-w-7xl px-4 pt-4 sm:pt-6">
          <HeroSlider banners={banners} />
        </div>
      ) : !bannersLoaded ? (
        <div className="mx-auto max-w-7xl px-4 pt-4 sm:pt-6">
          <div className="aspect-[16/9] w-full animate-pulse rounded-xl bg-slate-100 sm:aspect-[2.5/1]" />
        </div>
      ) : (
        <section className="bg-gradient-to-br from-emerald-700 to-emerald-900 text-white">
          <div className="mx-auto flex max-w-7xl flex-col items-start gap-4 px-4 py-16 sm:py-24">
            <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide">
              Pakistan's Trusted Online Store
            </span>
            <p className="max-w-xl text-3xl font-extrabold leading-tight sm:text-5xl">
              Shop Everything You Need, Delivered to Your Door
            </p>
            <p className="max-w-lg text-emerald-100">
              Electronics, fashion, home essentials and more — with Cash on Delivery available nationwide.
            </p>
            <Link
              to="/shop"
              className="mt-2 rounded-lg bg-white px-6 py-3 text-sm font-bold text-emerald-800 hover:bg-emerald-50"
            >
              Start Shopping
            </Link>
          </div>
        </section>
      )}

      {state.justLanded?.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-6">
          <div className="rounded-2xl bg-gradient-to-r from-emerald-50 to-amber-50 p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-900">
                <span className="mr-2 rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-bold text-white align-middle">
                  NEW
                </span>
                Just Landed
              </h2>
              <Link to="/shop" className="text-sm font-semibold text-emerald-700 hover:underline">
                View all →
              </Link>
            </div>
            <ProductSlider products={state.justLanded} />
          </div>
        </section>
      )}

      {categories.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-8">
          <h2 className="mb-4 text-xl font-bold text-slate-900">Shop by Category</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/categories/${cat.slug}`}
                className="flex flex-col items-center rounded-2xl bg-amber-50/70 p-5 text-center transition-shadow hover:shadow-md"
              >
                <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl bg-white text-3xl shadow-md sm:h-24 sm:w-24">
                  {cat.image_url ? (
                    <img src={cat.image_url} alt={cat.name} className="h-full w-full object-cover" />
                  ) : (
                    categoryIcon(cat)
                  )}
                </div>
                <span className="mt-3 text-sm font-bold text-slate-900">{cat.name}</span>
                <span className="mt-0.5 text-xs text-slate-500">
                  {categoryItemCount(cat)} {categoryItemCount(cat) === 1 ? 'item' : 'items'}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <ProductRow title="Featured Products" products={state.featured} viewAllHref="/shop?featured=1" loading={state.loading} />
      <ProductRow title="New Arrivals" products={state.newArrivals} viewAllHref="/shop?new_arrival=1" loading={state.loading} />
      <ProductRow title="Best Sellers" products={state.bestSellers} viewAllHref="/shop?best_seller=1" loading={state.loading} />
      <ProductRow title="On Sale" products={state.onSale} viewAllHref="/shop?on_sale=1" loading={state.loading} />
    </div>
  );
}
