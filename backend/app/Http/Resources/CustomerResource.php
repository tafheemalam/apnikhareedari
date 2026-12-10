<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CustomerResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'is_active' => $this->is_active,
            'email_verified' => $this->hasVerifiedEmail(),
            'orders_count' => $this->whenCounted('orders'),
            'orders_total' => (float) ($this->orders_sum_total ?? 0),
            'created_at' => $this->created_at,
        ];
    }
}
