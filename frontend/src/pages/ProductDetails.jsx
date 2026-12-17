import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import * as catalogService from '../services/catalogService';
import * as wishlistService from '../services/wishlistService';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useSite } from '../context/SiteContext';
import { formatCurrency, formatDate, extractErrorMessage } from '../utils/format';
import { trackEvent } from '../utils/analytics';
import { toWhatsAppNumber } from '../utils/whatsapp';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import ProductCard from '../components/ProductCard';
import ErrorState from '../components/ui/ErrorState';
import StarRating from '../components/ui/StarRating';
import ZoomableImage from '../components/ui/ZoomableImage';
import Button from '../components/ui/Button';
import ReviewForm from '../components/ReviewForm';
import QuestionForm from '../components/QuestionForm';
import Seo, { SITE_URL } from '../components/common/Seo';
import { consumePrerenderedData } from '../utils/prerenderedData';

function findColorOption(options) {
  return options.find((opt) => opt.attribute_name.toLowerCase() === 'color' || opt.attribute_name.toLowerCase() === 'colour');
}

function hasVisibleImage(data) {
  return data.images?.length > 0 || (data.variations ?? []).some((v) => v.image_url);
}

export default function ProductDetails({ initialData } = {}) {
  const { slug } = useParams();
  const { addItem } = useCart();
  const { isAuthenticated } = useAuth();
  const { settings } = useSite();
  const toast = useToast();
  const navigate = useNavigate();

  // See Home.jsx for why this re-reads the embedded prerender payload —
  // without it this page re-fetched on mount regardless of initialData,
  // throwing away the already-rendered content.
  const seed = initialData ?? consumePrerenderedData('product');
  const [product, setProduct] = useState(seed ?? null);
  const [loading, setLoading] = useState(!seed);
  const [error, setError] = useState(false);
  const [activeImage, setActiveImage] = useState(0);
  const [showingVideo, setShowingVideo] = useState(() => !!seed && !hasVisibleImage(seed) && !!seed.video_url);
  const hasSeedRef = useRef(!!seed);
  const [selectedOptions, setSelectedOptions] = useState({});
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);
  const [buyingNow, setBuyingNow] = useState(false);
  const [inWishlist, setInWishlist] = useState(false);
  const [wishlistBusy, setWishlistBusy] = useState(false);

  useEffect(() => {
    // When seeded from the prerender snapshot, refresh price/stock in the
    // background without resetting what the visitor is already looking at.
    const silent = hasSeedRef.current;
    hasSeedRef.current = false;
    if (!silent) {
      setLoading(true);
      setError(false);
    }
    catalogService
      .getProduct(slug)
      .then((data) => {
        setProduct(data);
        if (silent) return;
        setActiveImage(0);
        // A product can be uploaded with only a video and no photos (on the
        // product itself or any variation) — show that video by default
        // instead of an empty "No image" placeholder.
        setShowingVideo(!hasVisibleImage(data) && !!data.video_url);
        setSelectedOptions({});
        setQuantity(1);
      })
      .catch(() => {
        if (!silent) setError(true);
      })
      .finally(() => {
        if (!silent) setLoading(false);
      });
  }, [slug]);

  useEffect(() => {
    if (!product) return;
    trackEvent('view_item', {
      currency: 'PKR',
      value: product.current_price,
      items: [
        {
          item_id: String(product.id),
          item_name: product.name,
          item_category: product.category?.name,
          price: product.current_price,
          quantity: 1,
        },
      ],
    });
  }, [product]);

  useEffect(() => {
    if (!isAuthenticated || !product) {
      setInWishlist(false);
      return;
    }
    wishlistService
      .getWishlist()
      .then((items) => setInWishlist(items.some((i) => i.product.id === product.id)))
      .catch(() => {});
  }, [isAuthenticated, product]);

  const attributeGroups = useMemo(() => {
    if (!product?.variations?.length) return {};
    const groups = {};
    product.variations.forEach((variation) => {
      variation.options.forEach((opt) => {
        groups[opt.attribute_name] = groups[opt.attribute_name] || new Set();
        groups[opt.attribute_name].add(opt.attribute_value);
      });
    });
    return Object.fromEntries(Object.entries(groups).map(([k, v]) => [k, [...v]]));
  }, [product]);

  const selectedVariation = useMemo(() => {
    if (!product?.has_variations) return null;
    return product.variations.find((variation) =>
      variation.options.every((opt) => selectedOptions[opt.attribute_name] === opt.attribute_value)
    );
  }, [product, selectedOptions]);

  // The gallery shows every color's photo up front — not just whichever one
  // happens to be selected — so a customer can see all 3 (or however many)
  // variant photos right away, plus the product's own photos.
  const images = useMemo(() => {
    const base = product?.images ?? [];
    const variantImages = (product?.variations ?? [])
      .filter((v) => v.image_url)
      .filter((v, i, arr) => arr.findIndex((other) => other.image_url === v.image_url) === i)
      .map((v) => ({ url: v.image_url, variation: v }));
    const rest = base.filter((img) => !variantImages.some((vi) => vi.url === img.url));
    return [...variantImages, ...rest];
  }, [product]);

  // The gallery image tracks Color only — picking a Size never changes it,
  // since a variation photo is almost always the same shirt/shoe regardless
  // of size, and tying the image to the exact Size+Color combo meant it
  // would randomly fall back to the placeholder whenever that specific
  // combo happened to have no photo of its own. Products without a "Color"
  // attribute fall back to matching whatever's currently selected.
  const previewImageVariation = useMemo(() => {
    if (!product?.has_variations) return null;

    const colorEntry = Object.entries(selectedOptions).find(([name]) => name.toLowerCase() === 'color' || name.toLowerCase() === 'colour');

    if (colorEntry) {
      const [colorName, colorValue] = colorEntry;
      return product.variations.find((variation) =>
        variation.image_url &&
        variation.options.some((opt) => opt.attribute_name === colorName && opt.attribute_value === colorValue)
      );
    }

    const entries = Object.entries(selectedOptions);
    if (!entries.length) return null;
    return product.variations.find((variation) =>
      variation.image_url &&
      entries.every(([name, value]) => variation.options.some((opt) => opt.attribute_name === name && opt.attribute_value === value))
    );
  }, [product, selectedOptions]);

  const variantImageUrl = previewImageVariation?.image_url;

  // Selecting a color (via the swatch) jumps the main viewer to that
  // photo's position in the gallery — the event that was missing before.
  useEffect(() => {
    if (!variantImageUrl) return;
    const idx = images.findIndex((img) => img.url === variantImageUrl);
    if (idx >= 0) {
      setActiveImage(idx);
      setShowingVideo(false);
    }
  }, [variantImageUrl, images]);

  // ...and clicking a thumbnail does the reverse: if that photo belongs to
  // a color variation, select that color too, so the swatches and the
  // gallery never fall out of sync with each other.
  function handleThumbnailClick(img, index) {
    setActiveImage(index);
    setShowingVideo(false);
    const colorOpt = img.variation && findColorOption(img.variation.options);
    if (colorOpt) {
      setSelectedOptions((prev) => ({ ...prev, [colorOpt.attribute_name]: colorOpt.attribute_value }));
    }
  }

  if (loading) return <LoadingSpinner className="min-h-[50vh]" />;
  if (error || !product) {
    return (
      <>
        <Seo title="Product Not Found" noindex />
        <ErrorState message="Product not found." />
      </>
    );
  }

  const needsVariation = product.has_variations;
  const canAddToCart = needsVariation ? !!selectedVariation : true;
  const allAttributeNames = Object.keys(attributeGroups);
  const allOptionsSelected = needsVariation && allAttributeNames.length > 0
    && allAttributeNames.every((name) => !!selectedOptions[name]);
  // null = not all options chosen yet; 0 = chosen but no matching active variation or stock=0
  const stock = needsVariation
    ? (selectedVariation ? (selectedVariation.stock_quantity ?? 0) : (allOptionsSelected ? 0 : null))
    : product.stock_quantity;
  const isOutOfStock = stock !== null && stock <= 0;

  const productImages = images.map((img) => img.url).filter(Boolean);
  const productJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.short_description || product.description || undefined,
    image: productImages.length ? productImages : undefined,
    sku: product.sku,
    brand: { '@type': 'Brand', name: 'ApniKhareedari' },
    aggregateRating: product.reviews_count > 0
      ? { '@type': 'AggregateRating', ratingValue: product.average_rating, reviewCount: product.reviews_count }
      : undefined,
    offers: {
      '@type': 'Offer',
      url: `${SITE_URL}/products/${product.slug}`,
      priceCurrency: 'PKR',
      price: product.current_price,
      availability: product.in_stock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    },
  };
  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
      { '@type': 'ListItem', position: 2, name: product.category.name, item: `${SITE_URL}/categories/${product.category.slug}` },
      { '@type': 'ListItem', position: 3, name: product.name, item: `${SITE_URL}/products/${product.slug}` },
    ],
  };

  function trackAddToCart() {
    const price = selectedVariation?.current_price ?? product.current_price;
    trackEvent('add_to_cart', {
      currency: 'PKR',
      value: price * quantity,
      items: [
        {
          item_id: String(product.id),
          item_name: product.name,
          item_category: product.category?.name,
          price,
          quantity,
        },
      ],
    });
  }

  async function handleAddToCart() {
    if (!canAddToCart) {
      toast.error('Please select all options first');
      return;
    }
    setAdding(true);
    try {
      await addItem({
        product_id: product.id,
        product_variation_id: selectedVariation?.id,
        quantity,
      });
      trackAddToCart();
      toast.success('Added to cart');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not add to cart'));
    } finally {
      setAdding(false);
    }
  }

  async function handleBuyNow() {
    if (!canAddToCart) {
      toast.error('Please select all options first');
      return;
    }
    setBuyingNow(true);
    try {
      await addItem({
        product_id: product.id,
        product_variation_id: selectedVariation?.id,
        quantity,
      });
      trackAddToCart();
      navigate('/checkout');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not add to cart'));
    } finally {
      setBuyingNow(false);
    }
  }

  async function handleToggleWishlist() {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    setWishlistBusy(true);
    try {
      if (inWishlist) {
        await wishlistService.removeFromWishlist(product.id);
        setInWishlist(false);
      } else {
        await wishlistService.addToWishlist(product.id);
        setInWishlist(true);
        toast.success('Added to wishlist');
      }
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setWishlistBusy(false);
    }
  }

  function showImageAt(index) {
    setShowingVideo(false);
    setActiveImage((index + images.length) % images.length);
  }

  function handleOrderOnWhatsApp() {
    if (!canAddToCart) {
      toast.error('Please select all options first');
      return;
    }
    const whatsappNumber = toWhatsAppNumber(settings['payment.whatsapp_number'] || '923232665835');
    const variation = selectedVariation ? ` (${selectedVariation.options.map((o) => o.attribute_value).join(', ')})` : '';
    const price = formatCurrency(selectedVariation?.current_price ?? product.current_price);
    const text = encodeURIComponent(
      `Hi! I'd like to order:\n\n*${product.name}${variation}*\nQty: ${quantity}\nPrice: ${price}\n\nPlease confirm availability and share payment details.`
    );
    window.open(`https://wa.me/${whatsappNumber}?text=${text}`, '_blank');
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <Seo
        title={product.name}
        description={`${product.short_description || product.description} Only ${formatCurrency(product.current_price)} with Cash on Delivery — shop online at ApniKhareedari with nationwide delivery across Pakistan.`}
        path={`/products/${product.slug}`}
        image={productImages[0]}
        type="product"
        jsonLd={[productJsonLd, breadcrumbJsonLd]}
      />
      <nav aria-label="Breadcrumb" className="mb-4 text-xs text-slate-500">
        <Link to="/" className="hover:text-emerald-700">Home</Link> /{' '}
        {product.category.status ? (
          <Link to={`/categories/${product.category.slug}`} className="hover:text-emerald-700">{product.category.name}</Link>
        ) : (
          <span>{product.category.name}</span>
        )} /{' '}
        <span className="text-slate-700">{product.name}</span>
      </nav>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <div>
          <div className="relative aspect-square overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {showingVideo && product.video_url ? (
              <video src={product.video_url} controls autoPlay playsInline className="h-full w-full bg-black" />
            ) : images[activeImage]?.url ? (
              <ZoomableImage src={images[activeImage].url} alt={product.name} />
            ) : (
              <div className="flex h-full items-center justify-center text-slate-300">No image</div>
            )}

            <button
              type="button"
              onClick={handleToggleWishlist}
              disabled={wishlistBusy}
              aria-label={inWishlist ? 'Remove from wishlist' : 'Add to wishlist'}
              className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-lg shadow-md backdrop-blur transition-colors hover:bg-white"
            >
              <span className={inWishlist ? 'text-red-500' : 'text-slate-400'}>{inWishlist ? '♥' : '♡'}</span>
            </button>

            {!showingVideo && images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => showImageAt(activeImage - 1)}
                  aria-label="Previous image"
                  className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-slate-700 shadow-md backdrop-blur transition-colors hover:bg-white"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="h-5 w-5"><path d="M15 18l-6-6 6-6" /></svg>
                </button>
                <button
                  type="button"
                  onClick={() => showImageAt(activeImage + 1)}
                  aria-label="Next image"
                  className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-slate-700 shadow-md backdrop-blur transition-colors hover:bg-white"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="h-5 w-5"><path d="M9 18l6-6-6-6" /></svg>
                </button>
              </>
            )}
          </div>
          {(images.length > 1 || product.video_url) && (
            <div className="mt-3 flex gap-2">
              {product.video_url && (
                <button
                  type="button"
                  onClick={() => setShowingVideo(true)}
                  className={`relative h-16 w-16 overflow-hidden rounded-lg border-2 bg-slate-900 ${showingVideo ? 'border-emerald-600' : 'border-transparent'}`}
                  aria-label="Play product video"
                >
                  <video src={product.video_url} muted playsInline preload="metadata" className="h-full w-full object-cover opacity-70" />
                  <span className="absolute inset-0 flex items-center justify-center text-white">
                    <svg viewBox="0 0 24 24" fill="currentColor" className="h-6 w-6"><path d="M8 5v14l11-7z" /></svg>
                  </span>
                </button>
              )}
              {images.map((img, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => handleThumbnailClick(img, i)}
                  className={`h-16 w-16 overflow-hidden rounded-lg border-2 ${!showingVideo && i === activeImage ? 'border-emerald-600' : 'border-transparent'}`}
                  aria-label={`View image ${i + 1} of ${product.name}`}
                >
                  {img.url && <img src={img.url} alt="" className="h-full w-full object-contain" />}
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <h1 className="text-2xl font-bold text-slate-900">{product.name}</h1>
          <div className="mt-2 flex items-center gap-3">
            {product.reviews_count > 0 && <StarRating value={product.average_rating} count={product.reviews_count} />}
            <span className="text-xs text-slate-500">SKU: {selectedVariation?.sku || product.sku}</span>
          </div>

          <div className="mt-4 flex items-baseline gap-3">
            <span className="text-3xl font-extrabold text-slate-900">
              {formatCurrency(selectedVariation?.current_price ?? product.current_price)}
            </span>
            {product.is_on_sale && !selectedVariation && (
              <span className="text-lg text-slate-500 line-through">{formatCurrency(product.price)}</span>
            )}
          </div>

          {product.short_description && <p className="mt-4 text-sm text-slate-600">{product.short_description}</p>}

          {product.seller_name && <p className="mt-2 text-xs text-slate-500">Sold by: {product.seller_name}</p>}
          {product.entry_date && <p className="mt-1 text-xs text-slate-500">Added on: {formatDate(product.entry_date)}</p>}

          {Object.entries(attributeGroups).map(([attributeName, values]) => (
            <div key={attributeName} className="mt-5">
              <p className="mb-2 text-sm font-semibold text-slate-700">{attributeName}</p>
              <div className="flex flex-wrap gap-2">
                {values.map((value) => (
                  <button
                    key={value}
                    onClick={() => setSelectedOptions((s) => ({ ...s, [attributeName]: value }))}
                    className={`rounded-lg border px-3 py-1.5 text-sm font-medium ${
                      selectedOptions[attributeName] === value
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                        : 'border-slate-300 text-slate-600 hover:border-slate-400'
                    }`}
                  >
                    {value}
                  </button>
                ))}
              </div>
            </div>
          ))}

          <div className="mt-5 flex items-center gap-4">
            <div className="flex items-center rounded-lg border border-slate-300">
              <button onClick={() => setQuantity((q) => Math.max(1, q - 1))} className="px-3 py-2 text-slate-600">-</button>
              <span className="w-10 text-center text-sm font-medium">{quantity}</span>
              <button onClick={() => setQuantity((q) => Math.min(stock ?? 99, q + 1))} className="px-3 py-2 text-slate-600">+</button>
            </div>
            {stock !== null && (
              <span className="text-sm text-slate-500">
                {stock > 0 ? `${stock} in stock` : 'Out of stock'}
              </span>
            )}
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <Button
              onClick={handleAddToCart}
              loading={adding}
              disabled={isOutOfStock || !canAddToCart}
              size="lg"
              variant="warning"
            >
              Add to Cart
            </Button>
            <Button
              onClick={handleBuyNow}
              loading={buyingNow}
              disabled={isOutOfStock || !canAddToCart}
              size="lg"
            >
              Buy Now
            </Button>
            <button
              type="button"
              onClick={handleOrderOnWhatsApp}
              disabled={isOutOfStock || !canAddToCart}
              className="flex items-center gap-2 rounded-xl bg-[#075E54] px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#054940] disabled:opacity-50 disabled:cursor-not-allowed active:scale-95 transition-transform"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
              </svg>
              Order on WhatsApp
            </button>
          </div>

          {product.description && (
            <div className="mt-8 border-t border-slate-200 pt-6">
              <h2 className="mb-2 text-sm font-bold text-slate-900">Description</h2>
              <p className="whitespace-pre-line text-sm text-slate-600">{product.description}</p>
            </div>
          )}
        </div>
      </div>

      <RelatedProducts slug={product.slug} />
      <ReviewsSection product={product} isAuthenticated={isAuthenticated} />
      <QuestionsSection product={product} isAuthenticated={isAuthenticated} />
    </div>
  );
}

function RelatedProducts({ slug }) {
  const [related, setRelated] = useState(null);

  useEffect(() => {
    setRelated(null);
    catalogService
      .getRelatedProducts(slug)
      .then((data) => setRelated(data))
      .catch(() => setRelated([]));
  }, [slug]);

  if (related === null || related.length === 0) return null;

  return (
    <div className="mt-12 border-t border-slate-200 pt-8">
      <h2 className="mb-4 text-xl font-bold text-slate-900">You May Also Like</h2>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {related.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </div>
  );
}

function ReviewsSection({ product, isAuthenticated }) {
  return (
    <div className="mt-12 border-t border-slate-200 pt-8">
      <h2 className="mb-4 text-xl font-bold text-slate-900">Customer Reviews</h2>
      {isAuthenticated && <ReviewForm productId={product.id} />}
      {product.reviews_count === 0 ? (
        <p className="mt-4 text-sm text-slate-500">No reviews yet. Be the first to review this product!</p>
      ) : (
        <ReviewList productId={product.id} />
      )}
    </div>
  );
}

function ReviewList({ productId }) {
  const [reviews, setReviews] = useState(null);

  useEffect(() => {
    catalogService.getProductReviews(productId).then((data) => setReviews(data.data));
  }, [productId]);

  if (!reviews) return <LoadingSpinner size="sm" />;

  return (
    <div className="mt-4 space-y-4">
      {reviews.map((review) => (
        <div key={review.id} className="rounded-lg border border-slate-200 p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-800">{review.customer_name}</span>
            <StarRating value={review.rating} size="text-sm" />
          </div>
          {review.title && <p className="mt-1 text-sm font-medium text-slate-700">{review.title}</p>}
          {review.comment && <p className="mt-1 text-sm text-slate-600">{review.comment}</p>}
        </div>
      ))}
    </div>
  );
}

function QuestionsSection({ product, isAuthenticated }) {
  const [questions, setQuestions] = useState(null);

  function load() {
    catalogService.getProductQuestions(product.id).then((data) => setQuestions(data.data));
  }

  useEffect(load, [product.id]);

  return (
    <div className="mt-12 border-t border-slate-200 pt-8">
      <h2 className="mb-4 text-xl font-bold text-slate-900">Questions &amp; Answers</h2>
      {isAuthenticated ? (
        <QuestionForm productId={product.id} onSubmitted={load} />
      ) : (
        <p className="mb-6 text-sm text-slate-500">
          <Link to="/login" className="font-semibold text-emerald-700 hover:underline">Login</Link> to ask a question about this product.
        </p>
      )}

      {questions === null ? (
        <LoadingSpinner size="sm" />
      ) : questions.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">No questions yet. Be the first to ask!</p>
      ) : (
        <div className="space-y-4">
          {questions.map((q) => (
            <QuestionItem key={q.id} question={q} isAuthenticated={isAuthenticated} onAnswered={load} />
          ))}
        </div>
      )}
    </div>
  );
}

function QuestionItem({ question, isAuthenticated, onAnswered }) {
  const [showAnswerForm, setShowAnswerForm] = useState(false);

  return (
    <div className="rounded-lg border border-slate-200 p-4">
      <p className="text-sm font-semibold text-slate-800">Q: {question.question}</p>
      <p className="mt-1 text-xs text-slate-400">Asked by {question.customer_name} · {formatDate(question.created_at)}</p>

      {question.answers.length > 0 && (
        <div className="mt-3 space-y-2 border-l-2 border-emerald-100 pl-3">
          {question.answers.map((a) => (
            <div key={a.id}>
              <p className="text-sm text-slate-700">
                <span className="font-semibold text-emerald-700">A:</span> {a.answer}
                {a.is_seller_answer && (
                  <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">SELLER</span>
                )}
              </p>
              <p className="text-xs text-slate-400">{a.customer_name} · {formatDate(a.created_at)}</p>
            </div>
          ))}
        </div>
      )}

      {isAuthenticated && (
        showAnswerForm ? (
          <AnswerForm
            questionId={question.id}
            onSubmitted={() => { setShowAnswerForm(false); onAnswered(); }}
            onCancel={() => setShowAnswerForm(false)}
          />
        ) : (
          <button onClick={() => setShowAnswerForm(true)} className="mt-2 text-xs font-medium text-emerald-700 hover:underline">
            Answer this question
          </button>
        )
      )}
    </div>
  );
}

function AnswerForm({ questionId, onSubmitted, onCancel }) {
  const toast = useToast();
  const [answer, setAnswer] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (answer.trim().length < 2) {
      toast.error('Please enter an answer');
      return;
    }
    setSubmitting(true);
    try {
      await catalogService.submitAnswer(questionId, { answer });
      toast.success('Answer submitted');
      setAnswer('');
      onSubmitted();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not submit answer'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-3 flex gap-2">
      <input
        value={answer}
        onChange={(e) => setAnswer(e.target.value)}
        placeholder="Write your answer..."
        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
      />
      <Button type="submit" size="sm" loading={submitting}>Post</Button>
      <button type="button" onClick={onCancel} className="text-xs text-slate-500 hover:underline">Cancel</button>
    </form>
  );
}
