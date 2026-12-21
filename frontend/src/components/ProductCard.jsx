import { Link } from 'react-router-dom';
import { formatCurrency, formatDate } from '../utils/format';
import StarRating from './ui/StarRating';

const NEW_BADGE_DAYS = 14;

// "NEW" for products entered in the last two weeks.
export function isNewProduct(product) {
  if (!product.entry_date) return false;
  const entered = new Date(`${product.entry_date}T00:00:00`);
  if (Number.isNaN(entered.getTime())) return false;
  const ageDays = (Date.now() - entered.getTime()) / 86400000;
  return ageDays <= NEW_BADGE_DAYS;
}

export default function ProductCard({ product }) {
  const isNew = isNewProduct(product);
  const image = product.primary_image_url || product.images?.[0]?.url;
  const discountPercent =
    product.is_on_sale && product.price
      ? Math.round(((product.price - product.sale_price) / product.price) * 100)
      : null;

  return (
    <Link
      to={`/products/${product.slug}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-shadow hover:shadow-md"
    >
      <div className="relative aspect-square w-full overflow-hidden bg-slate-100">
        {image ? (
          <img
            src={image}
            alt={product.name}
            loading="lazy"
            className="h-full w-full object-contain transition-transform group-hover:scale-105"
          />
        ) : product.video_url ? (
          <>
            <video src={product.video_url} muted playsInline preload="metadata" className="h-full w-full object-cover opacity-80" />
            <span className="absolute inset-0 flex items-center justify-center text-white">
              <svg viewBox="0 0 24 24" fill="currentColor" className="h-8 w-8 drop-shadow"><path d="M8 5v14l11-7z" /></svg>
            </span>
          </>
        ) : (
          <div className="flex h-full w-full items-center justify-center text-slate-300">No image</div>
        )}
        {discountPercent > 0 && (
          <span className="absolute left-2 top-2 rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">
            -{discountPercent}%
          </span>
        )}
        {isNew && (
          <span
            className={`absolute left-2 rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-bold text-white ${
              discountPercent > 0 ? 'top-9' : 'top-2'
            }`}
          >
            NEW
          </span>
        )}
        {!product.in_stock && (
          <span className="absolute inset-0 flex items-center justify-center bg-white/70 text-sm font-semibold text-slate-700">
            Out of stock
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <p className="line-clamp-2 text-sm font-medium text-slate-800">{product.name}</p>
        {product.reviews_count > 0 && <StarRating value={product.average_rating} count={product.reviews_count} size="text-xs" />}
        {product.entry_date && <p className="text-[11px] text-slate-500">Added {formatDate(product.entry_date)}</p>}
        <div className="mt-auto flex items-baseline gap-2 pt-1">
          <span className="text-base font-bold text-slate-900">{formatCurrency(product.current_price ?? product.price)}</span>
          {product.is_on_sale && (
            <span className="text-xs text-slate-500 line-through">{formatCurrency(product.price)}</span>
          )}
        </div>
      </div>
    </Link>
  );
}
