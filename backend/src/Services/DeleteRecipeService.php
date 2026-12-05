<?php

declare(strict_types=1);

namespace App\Services;

final class DeleteRecipeService
{
    public function __construct(
        private readonly RecipeAuth $auth = new RecipeAuth(),
        private readonly RecipeHardDelete $hardDelete = new RecipeHardDelete(),
    ) {
    }

    public function handle(string $slug): void
    {
        $recipe = $this->auth->requireEditableRecipe($slug);
        $this->hardDelete->deleteRow($recipe);
    }
}
