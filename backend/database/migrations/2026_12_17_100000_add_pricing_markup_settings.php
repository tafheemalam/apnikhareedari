<?php

use App\Models\Setting;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        Setting::firstOrCreate(['key' => 'pricing.markup_enabled'], ['value' => '0', 'group' => 'pricing']);
        Setting::firstOrCreate(['key' => 'pricing.markup_percentage'], ['value' => '', 'group' => 'pricing']);
    }

    public function down(): void
    {
        Setting::whereIn('key', ['pricing.markup_enabled', 'pricing.markup_percentage'])->delete();
    }
};
