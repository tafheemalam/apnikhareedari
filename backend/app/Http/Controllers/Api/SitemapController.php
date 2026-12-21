<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\BlogPost;
use App\Models\Category;
use App\Models\Product;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Cache;

class SitemapController extends Controller
{
    public function index(): Response
    {
        $xml = Cache::remember('sitemap.xml', 3600, fn () => $this->buildXml());

        return response($xml, 200)->header('Content-Type', 'application/xml; charset=UTF-8');
    }

    private function buildXml(): string
    {
        $base = rtrim(config('app.frontend_url'), '/');

        $urls = collect([
            ['loc' => $base.'/', 'changefreq' => 'daily', 'priority' => '1.0'],
            ['loc' => $base.'/shop', 'changefreq' => 'daily', 'priority' => '0.9'],
            ['loc' => $base.'/blog', 'changefreq' => 'weekly', 'priority' => '0.6'],
        ]);

        $urls = $urls->merge(
            BlogPost::published()->get(['slug', 'updated_at'])->map(fn ($post) => [
                'loc' => $base.'/blog/'.$post->slug,
                'lastmod' => $post->updated_at?->toAtomString(),
                'changefreq' => 'monthly',
                'priority' => '0.6',
            ])
        );

        // Categories with no active products (their own or their subcategories')
        // are left out: Google treats empty listing pages as soft 404s.
        $productCounts = Product::where('status', true)
            ->selectRaw('category_id, COUNT(*) as total')
            ->groupBy('category_id')
            ->pluck('total', 'category_id');

        $categories = Category::active()->get(['id', 'parent_id', 'slug', 'updated_at']);
        $childTotals = $categories->groupBy('parent_id')
            ->map(fn ($children) => $children->sum(fn ($child) => $productCounts[$child->id] ?? 0));

        $urls = $urls->merge(
            $categories->filter(
                fn ($category) => (($productCounts[$category->id] ?? 0) + ($childTotals[$category->id] ?? 0)) > 0
            )->map(fn ($category) => [
                'loc' => $base.'/categories/'.$category->slug,
                'lastmod' => $category->updated_at?->toAtomString(),
                'changefreq' => 'weekly',
                'priority' => '0.8',
            ])
        );

        $urls = $urls->merge(
            Product::where('status', true)->get(['slug', 'updated_at'])->map(fn ($product) => [
                'loc' => $base.'/products/'.$product->slug,
                'lastmod' => $product->updated_at?->toAtomString(),
                'changefreq' => 'weekly',
                'priority' => '0.7',
            ])
        );

        $xml = '<?xml version="1.0" encoding="UTF-8"?>'."\n";
        $xml .= '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'."\n";

        foreach ($urls as $url) {
            $xml .= '  <url>'."\n";
            $xml .= '    <loc>'.e($url['loc']).'</loc>'."\n";
            if (! empty($url['lastmod'])) {
                $xml .= '    <lastmod>'.$url['lastmod'].'</lastmod>'."\n";
            }
            $xml .= '    <changefreq>'.$url['changefreq'].'</changefreq>'."\n";
            $xml .= '    <priority>'.$url['priority'].'</priority>'."\n";
            $xml .= '  </url>'."\n";
        }

        $xml .= '</urlset>';

        return $xml;
    }
}
