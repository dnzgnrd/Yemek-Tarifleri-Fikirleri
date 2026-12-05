<?php

declare(strict_types=1);

namespace App\Services;

final class VerifyEditTokenService
{
    public function __construct(
        private readonly EditTokenAuth $auth = new EditTokenAuth(),
    ) {
    }

    /**
     * @return array{valid: true}
     */
    public function handle(string $slug): array
    {
        $this->auth->requireRecipe($slug);

        return ['valid' => true];
    }
}
