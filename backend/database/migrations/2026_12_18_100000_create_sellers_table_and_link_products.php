<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('sellers', function (Blueprint $table) {
            $table->id();
            $table->string('name')->unique();
            $table->string('phone', 50)->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        Schema::table('products', function (Blueprint $table) {
            $table->foreignId('seller_id')->nullable()->after('barcode')->constrained('sellers')->nullOnDelete();
        });

        // Turn every seller name already typed into a product into a real seller.
        $names = DB::table('products')->whereNotNull('seller_name')->pluck('seller_name')
            ->map(fn ($name) => trim($name))->filter()->unique();

        foreach ($names as $name) {
            $sellerId = DB::table('sellers')->where('name', $name)->value('id')
                ?? DB::table('sellers')->insertGetId(['name' => $name, 'created_at' => now(), 'updated_at' => now()]);

            DB::table('products')->where('seller_name', $name)->update(['seller_id' => $sellerId]);
        }

        Schema::table('products', function (Blueprint $table) {
            $table->dropColumn('seller_name');
        });
    }

    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->string('seller_name')->nullable()->after('barcode');
        });

        DB::statement('UPDATE products p JOIN sellers s ON s.id = p.seller_id SET p.seller_name = s.name');

        Schema::table('products', function (Blueprint $table) {
            $table->dropConstrainedForeignId('seller_id');
        });

        Schema::dropIfExists('sellers');
    }
};
