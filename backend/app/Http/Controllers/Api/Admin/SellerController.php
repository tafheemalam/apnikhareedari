<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\SellerRequest;
use App\Models\Seller;
use Illuminate\Http\JsonResponse;

class SellerController extends Controller
{
    public function index(): JsonResponse
    {
        return $this->success(Seller::withCount('products')->orderBy('name')->get());
    }

    public function store(SellerRequest $request): JsonResponse
    {
        $seller = Seller::create($request->validated());

        return $this->success($seller, 'Seller created successfully', 201);
    }

    public function update(SellerRequest $request, Seller $seller): JsonResponse
    {
        $seller->update($request->validated());

        return $this->success($seller, 'Seller updated successfully');
    }

    // Products linked to this seller are kept; their seller is simply cleared (FK nullOnDelete).
    public function destroy(Seller $seller): JsonResponse
    {
        $seller->delete();

        return $this->success(null, 'Seller deleted successfully');
    }
}
