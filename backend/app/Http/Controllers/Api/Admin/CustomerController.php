<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\CustomerResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CustomerController extends Controller
{
    // Mirrors AdminUserController's admin-role list — everyone else is a customer,
    // whether they registered directly or got an account auto-created at guest checkout.
    private const ADMIN_ROLES = ['Super Admin', 'Admin', 'Inventory Manager', 'Order Manager'];

    public function index(Request $request): JsonResponse
    {
        $customers = User::query()
            ->whereDoesntHave('roles', fn ($q) => $q->whereIn('name', self::ADMIN_ROLES))
            ->withCount('orders')
            ->withSum('orders', 'total')
            ->when($request->filled('search'), function ($q) use ($request) {
                $term = $request->string('search');
                $q->where(function ($sub) use ($term) {
                    $sub->where('name', 'like', "%{$term}%")
                        ->orWhere('email', 'like', "%{$term}%")
                        ->orWhere('phone', 'like', "%{$term}%");
                });
            })
            ->latest()
            ->paginate($request->integer('per_page', 20));

        return $this->success($customers->through(fn ($user) => new CustomerResource($user)));
    }
}
