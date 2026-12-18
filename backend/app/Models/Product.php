<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;

class Product extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'category_id',
        'name',
        'slug',
        'sku',
        'barcode',
        'seller_id',
        'entry_date',
        'short_description',
        'description',
        'video',
        'specifications',
        'price',
        'sale_price',
        'cost_price',
        'weight',
        'has_variations',
        'status',
        'featured',
        'new_arrival',
        'best_seller',
        'show_in_basket',
    ];

    protected function casts(): array
    {
        return [
            'specifications' => 'array',
            'entry_date' => 'date:Y-m-d',
            'price_updated_at' => 'datetime',
            'price' => 'decimal:2',
            'sale_price' => 'decimal:2',
            'cost_price' => 'decimal:2',
            'weight' => 'decimal:2',
            'has_variations' => 'boolean',
            'status' => 'boolean',
            'featured' => 'boolean',
            'new_arrival' => 'boolean',
            'best_seller' => 'boolean',
            'show_in_basket' => 'boolean',
        ];
    }

    protected static function booted(): void
    {
        static::saving(function (Product $product) {
            if (! $product->exists) {
                $product->price_updated_at = now();

                return;
            }

            // Compare as numbers: re-saving "1850" against a stored "1850.00" isn't a price change.
            foreach (['price', 'sale_price', 'cost_price'] as $field) {
                if ($product->isDirty($field) && (float) $product->getOriginal($field) !== (float) $product->{$field}) {
                    $product->price_updated_at = now();

                    return;
                }
            }
        });
    }

    public function scopePriceNotUpdatedSince(Builder $query, int $days): Builder
    {
        return $query->where(fn (Builder $q) => $q->whereNull('price_updated_at')
            ->orWhere('price_updated_at', '<', now()->subDays($days)));
    }

    public function seller(): BelongsTo
    {
        return $this->belongsTo(Seller::class);
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function images(): HasMany
    {
        return $this->hasMany(ProductImage::class)->orderBy('sort_order');
    }

    public function primaryImage(): HasOne
    {
        return $this->hasOne(ProductImage::class)->where('is_primary', true);
    }

    public function variations(): HasMany
    {
        return $this->hasMany(ProductVariation::class);
    }

    public function inventory(): HasOne
    {
        return $this->hasOne(Inventory::class)->whereNull('product_variation_id');
    }

    public function inventoryTransactions(): HasMany
    {
        return $this->hasMany(InventoryTransaction::class);
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(ProductReview::class);
    }

    public function approvedReviews(): HasMany
    {
        return $this->reviews()->where('status', 'approved');
    }

    public function questions(): HasMany
    {
        return $this->hasMany(ProductQuestion::class);
    }

    public function approvedQuestions(): HasMany
    {
        return $this->questions()->where('status', 'approved');
    }

    public function getCurrentPriceAttribute(): string
    {
        return $this->sale_price ?? $this->price;
    }

    public function getIsOnSaleAttribute(): bool
    {
        return $this->sale_price !== null && (float) $this->sale_price < (float) $this->price;
    }

    public function getStockQuantityAttribute(): int
    {
        if ($this->has_variations) {
            return (int) $this->variations()
                ->join('inventory', 'inventory.product_variation_id', '=', 'product_variations.id')
                ->sum('inventory.quantity');
        }

        return (int) ($this->inventory?->quantity ?? 0);
    }

    public function getInStockAttribute(): bool
    {
        return $this->stock_quantity > 0;
    }

    /**
     * Weight used for shipping cost calculation — falls back to 1kg for
     * products the admin hasn't weighed yet, rather than charging nothing.
     */
    public function getShippingWeightAttribute(): float
    {
        return (float) ($this->weight ?? 1.0);
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('status', true);
    }

    public function scopeFeatured(Builder $query): Builder
    {
        return $query->where('featured', true);
    }

    public function scopeNewArrival(Builder $query): Builder
    {
        return $query->where('new_arrival', true);
    }

    public function scopeBestSeller(Builder $query): Builder
    {
        return $query->where('best_seller', true);
    }

    public function scopeOnSale(Builder $query): Builder
    {
        return $query->whereNotNull('sale_price')->whereColumn('sale_price', '<', 'price');
    }

    public function scopeSearch(Builder $query, ?string $term): Builder
    {
        if (! $term) {
            return $query;
        }

        return $query->where(function (Builder $q) use ($term) {
            $q->where('name', 'like', "%{$term}%")
                ->orWhere('sku', 'like', "%{$term}%")
                ->orWhere('short_description', 'like', "%{$term}%");
        });
    }
}
