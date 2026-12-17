<?php

namespace Database\Seeders;

use App\Models\Setting;
use Illuminate\Database\Seeder;

class SettingsSeeder extends Seeder
{
    public function run(): void
    {
        $defaults = [
            'store' => [
                'store.name' => 'ApniKhareedari',
                'store.logo' => null,
                'store.favicon' => null,
                'store.email' => 'support@apnikhareedari.pk',
                'store.phone' => '+92 300 1234567',
                'store.address' => 'Shahrah-e-Faisal, Karachi, Pakistan',
            ],
            'payment' => [
                'payment.cod_enabled' => '1',
                'payment.online_enabled' => '1',
                'payment.active_gateway' => 'mock',
                'payment.jazzcash_enabled' => '0',
                'payment.easypaisa_enabled' => '0',
                'payment.jazzcash_number' => null,
                'payment.jazzcash_account_title' => null,
                'payment.easypaisa_number' => null,
                'payment.easypaisa_account_title' => null,
                'payment.whatsapp_number' => null,
            ],
            'shipping' => [
                'shipping.default_rate' => '250',
                'shipping.weight_base_rate' => '300',
                'shipping.weight_increment_rate' => '150',
            ],
            'tax' => [
                'tax.enabled' => '0',
                'tax.percentage' => '0',
            ],
            'pricing' => [
                'pricing.markup_enabled' => '0',
                'pricing.markup_percentage' => '',
            ],
            'email' => [
                'mail.from_address' => 'noreply@apnikhareedari.pk',
                'mail.from_name' => 'ApniKhareedari',
            ],
            'social' => [
                'social.facebook' => null,
                'social.instagram' => null,
                'social.tiktok' => null,
                'social.youtube' => null,
            ],
        ];

        foreach ($defaults as $group => $settings) {
            foreach ($settings as $key => $value) {
                Setting::firstOrCreate(['key' => $key], ['value' => $value, 'group' => $group]);
            }
        }
    }
}
