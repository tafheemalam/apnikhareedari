<?php

namespace Database\Seeders;

use App\Models\ShippingZone;
use Illuminate\Database\Seeder;

class ShippingSeeder extends Seeder
{
    public const ZONES = [
        ['name' => 'Karachi', 'rate' => 200, 'min' => 1, 'max' => 2],
        ['name' => 'Lahore', 'rate' => 250, 'min' => 2, 'max' => 4],
        ['name' => 'Islamabad', 'rate' => 250, 'min' => 2, 'max' => 4],
        ['name' => 'Other Cities', 'rate' => 350, 'min' => 3, 'max' => 6],
    ];

    public function run(): void
    {
        foreach (self::ZONES as $zone) {
            $shippingZone = ShippingZone::firstOrCreate(['name' => $zone['name']], ['status' => true]);

            $shippingZone->rates()->firstOrCreate([], [
                'rate' => $zone['rate'],
                'estimated_delivery_days_min' => $zone['min'],
                'estimated_delivery_days_max' => $zone['max'],
            ]);
        }
    }
}
