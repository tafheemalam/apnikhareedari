<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('shipping_rates', function (Blueprint $table) {
            $table->dropColumn('free_shipping_threshold');
        });

        DB::table('settings')->where('key', 'shipping.free_shipping_threshold')->delete();
    }

    public function down(): void
    {
        Schema::table('shipping_rates', function (Blueprint $table) {
            $table->decimal('free_shipping_threshold', 10, 2)->nullable();
        });
    }
};
