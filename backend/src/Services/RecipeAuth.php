<?php

declare(strict_types=1);

namespace App\Services;

use App\Database;
use PDO;

/**
 * Tarif düzenleme/silme: sahip oturumu (+CSRF+Origin) veya admin token.
 */
final class RecipeAuth
{
    public function __construct(
        private readonly AuthSession $session = new AuthSession(),
        private readonly AdminAuth $admin = new AdminAuth(),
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
            throw new ForbiddenException();
        }

        $ownerId = $row['user_id'] !== null ? (int) $row['user_id'] : null;
        $current = $this->session->userId();

        if ($ownerId !== null && $current !== null && $current === $ownerId) {
            $this->session->requireCsrfAndOrigin();

            return $row;
        }

        throw new ForbiddenException();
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
                    author_name, is_hidden,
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
