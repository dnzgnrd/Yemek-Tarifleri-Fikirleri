<?php

declare(strict_types=1);

namespace App\Services;

use App\Database;
use PDO;

/**
 * Tarif düzenleme/silme: sahip oturumu (+CSRF), admin token, veya legacy edit_token (user_id NULL).
 */
final class RecipeAuth
{
    public function __construct(
        private readonly AuthSession $session = new AuthSession(),
        private readonly AdminAuth $admin = new AdminAuth(),
        private readonly EditTokenAuth $editToken = new EditTokenAuth(),
    ) {
    }

    /**
     * @return array<string, mixed>
     */
    public function requireEditableRecipe(string $slug): array
    {
        if ($slug === '') {
            throw new ForbiddenException();
        }

        if ($this->admin->hasValidToken()) {
            $this->admin->require();
            $row = $this->fetchBySlug($slug);
            if ($row === null) {
                throw new ForbiddenException();
            }

            return $row;
        }

        $row = $this->fetchBySlug($slug);
        if ($row === null) {
            return $this->editToken->requireRecipe($slug);
        }

        $ownerId = $row['user_id'] !== null ? (int) $row['user_id'] : null;
        $current = $this->session->userId();

        if ($ownerId !== null) {
            if ($current !== null && $current === $ownerId) {
                $this->session->requireCsrf();

                return $row;
            }
            throw new ForbiddenException();
        }

        return $this->editToken->requireRecipe($slug);
    }

    /**
     * @return array<string, mixed>|null
     */
    private function fetchBySlug(string $slug): ?array
    {
        $stmt = Database::connection()->prepare(
            'SELECT id, user_id, category_id, title, slug, description,
                    cover_image_path, video_path,
                    prep_time_minutes, cook_time_minutes, servings, difficulty,
                    author_name, edit_token_hash, is_hidden,
                    view_count, avg_rating, rating_count,
                    created_at, updated_at
             FROM recipes
             WHERE slug = :slug
             LIMIT 1'
        );
        $stmt->execute(['slug' => $slug]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        return $row === false ? null : $row;
    }
}
