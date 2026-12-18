<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->timestamp('price_updated_at')->nullable()->after('cost_price');
        });

        // The real date of the last price change wasn't recorded before now, so the
        // last time the product was edited is the closest starting point.
        DB::statement('UPDATE products SET price_updated_at = updated_at');
    }

    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->dropColumn('price_updated_at');
        });
    }
};
