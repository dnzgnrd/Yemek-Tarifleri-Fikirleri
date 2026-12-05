<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Repositories\CategoryRepository;
use App\Response;

final class CategoryController
{
    public function __construct(
        private readonly CategoryRepository $categories = new CategoryRepository(),
    ) {
    }

    public function index(): void
    {
        try {
            Response::json([
                'items' => $this->categories->all(),
            ]);
        } catch (\Throwable $e) {
            Response::serverError($e);
        }
    }
}
