<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        // JazzCash keeps the number that was already live under the old shared
        // field; EasyPaisa gets its own number/title for the first time.
        $values = [
            'payment.jazzcash_number' => '+92 3232665835',
            'payment.jazzcash_account_title' => 'Madeeha Nida',
            'payment.easypaisa_number' => '300 2510753',
            'payment.easypaisa_account_title' => 'Tafheem Alam',
        ];

        foreach ($values as $key => $value) {
            DB::table('settings')->updateOrInsert(
                ['key' => $key],
                ['value' => $value, 'group' => 'payment', 'updated_at' => now(), 'created_at' => now()]
            );
        }

        // Split out of the old shared fields — JazzCash and EasyPaisa always
        // displayed the exact same account on the payment instructions page.
        DB::table('settings')->whereIn('key', ['payment.mobile_payment_number', 'payment.account_title'])->delete();
    }

    public function down(): void
    {
        DB::table('settings')->whereIn('key', [
            'payment.jazzcash_number',
            'payment.jazzcash_account_title',
            'payment.easypaisa_number',
            'payment.easypaisa_account_title',
        ])->delete();

        DB::table('settings')->insert([
            ['key' => 'payment.mobile_payment_number', 'value' => '+92 3232665835', 'group' => 'payment', 'created_at' => now(), 'updated_at' => now()],
            ['key' => 'payment.account_title', 'value' => 'Madiha Nida', 'group' => 'payment', 'created_at' => now(), 'updated_at' => now()],
        ]);
    }
};
