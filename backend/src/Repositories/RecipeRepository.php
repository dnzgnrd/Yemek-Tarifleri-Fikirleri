<?php

declare(strict_types=1);

namespace App\Repositories;

use App\Database;
use App\Resources\RecipeResource;
use App\Support\Text;
use PDO;

final class RecipeRepository
{
    private const PER_PAGE = 12;

    /**
     * @return array{items: list<array<string, mixed>>, page: int, perPage: int, total: int, totalPages: int}
     */
    public function list(array $filters): array
    {
        $page = max(1, (int) ($filters['page'] ?? 1));
        $perPage = self::PER_PAGE;
        $offset = ($page - 1) * $perPage;

        $where = ['r.is_hidden = 0'];
        $params = [];

        $q = trim((string) ($filters['q'] ?? ''));
        if ($q !== '') {
            $titleFold = Text::sqlTurkishFoldExpr('r.title');
            $descFold = Text::sqlTurkishFoldExpr('r.description');
            $where[] = "({$titleFold} LIKE :q_title ESCAPE '\\\\'
                         OR {$descFold} LIKE :q_desc ESCAPE '\\\\')";
            $like = '%' . Text::escapeLike(Text::turkishFold($q)) . '%';
            $params['q_title'] = $like;
            $params['q_desc'] = $like;
        }

        $category = trim((string) ($filters['category'] ?? ''));
        if ($category !== '') {
            if (ctype_digit($category)) {
                $where[] = 'r.category_id = :category_id';
                $params['category_id'] = (int) $category;
            } else {
                $where[] = 'c.slug = :category_slug';
                $params['category_slug'] = $category;
            }
        }

        $sort = (string) ($filters['sort'] ?? 'newest');
        $orderBy = match ($sort) {
            'popular' => 'r.rating_count DESC, r.created_at DESC',
            'rating' => 'r.avg_rating DESC, r.rating_count DESC, r.created_at DESC',
            default => 'r.created_at DESC',
        };

        $whereSql = implode(' AND ', $where);
        $pdo = Database::connection();

        $countStmt = $pdo->prepare(
            "SELECT COUNT(*) AS total
             FROM recipes r
             LEFT JOIN categories c ON c.id = r.category_id
             WHERE {$whereSql}"
        );
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();

        $sql = "SELECT
                    r.id,
                    r.title,
                    r.slug,
                    r.cover_image_path,
                    r.video_path,
                    r.category_id,
                    c.name AS category_name,
                    c.slug AS category_slug,
                    r.prep_time_minutes,
                    r.cook_time_minutes,
                    r.servings,
                    r.difficulty,
                    r.is_hidden,
                    r.view_count,
                    r.created_at,
                    r.updated_at,
                    COALESCE(r.avg_rating, 0) AS average_rating,
                    r.rating_count AS rating_count
                FROM recipes r
                LEFT JOIN categories c ON c.id = r.category_id
                WHERE {$whereSql}
                ORDER BY {$orderBy}
                LIMIT {$perPage} OFFSET {$offset}";

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $items = array_map(
            static fn (array $row): array => RecipeResource::summary($row),
            $rows
        );

        return [
            'items' => $items,
            'page' => $page,
            'perPage' => $perPage,
            'total' => $total,
            'totalPages' => $total > 0 ? (int) ceil($total / $perPage) : 0,
        ];
    }

    /**
     * Başlık önerisi: yalnızca title, gizli hariç.
     * Sıra: q ile başlayanlar → içinde geçenler → avg_rating DESC → created_at DESC.
     *
     * @return list<array<string, mixed>>
     */
    public function suggest(string $q, int $limit): array
    {
        $folded = Text::escapeLike(Text::turkishFold($q));
        $titleFold = Text::sqlTurkishFoldExpr('r.title');
        $params = [
            'q_contains' => '%' . $folded . '%',
            'q_prefix' => $folded . '%',
        ];

        $sql = "SELECT
                    r.title,
                    r.slug,
                    r.cover_image_path,
                    r.video_path,
                    c.name AS category_name,
                    c.slug AS category_slug
                FROM recipes r
                LEFT JOIN categories c ON c.id = r.category_id
                WHERE r.is_hidden = 0
                  AND {$titleFold} LIKE :q_contains ESCAPE '\\\\'
                ORDER BY
                    CASE
                        WHEN {$titleFold} LIKE :q_prefix ESCAPE '\\\\' THEN 0
                        ELSE 1
                    END ASC,
                    r.avg_rating DESC,
                    r.created_at DESC
                LIMIT {$limit}";

        $stmt = Database::connection()->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        return array_map(
            static fn (array $row): array => RecipeResource::suggest($row),
            $rows
        );
    }

    public function findVisibleIdBySlug(string $slug): ?int
    {
        $stmt = Database::connection()->prepare(
            'SELECT id FROM recipes WHERE slug = :slug AND is_hidden = 0 LIMIT 1'
        );
        $stmt->execute(['slug' => $slug]);
        $id = $stmt->fetchColumn();

        return $id === false ? null : (int) $id;
    }

    /**
     * Görünür tarif; gizli veya yoksa null. view_count artırır.
     *
     * @return array<string, mixed>|null
     */
    public function findVisibleDetailBySlug(string $slug): ?array
    {
        $row = $this->fetchRecipeRowBySlug($slug);
        if ($row === null || (int) $row['is_hidden'] === 1) {
            return null;
        }

        $recipeId = (int) $row['id'];
        $inc = Database::connection()->prepare(
            'UPDATE recipes SET view_count = view_count + 1 WHERE id = :id AND is_hidden = 0'
        );
        $inc->execute(['id' => $recipeId]);
        $row['view_count'] = (int) $row['view_count'] + 1;

        return $this->hydrateDetail($row);
    }

    /**
     * Düzenleme sonrası cevap: view artmaz, gizli tarif de dönebilir.
     *
     * @return array<string, mixed>|null
     */
    public function findDetailBySlugWithoutViewInc(string $slug): ?array
    {
        $row = $this->fetchRecipeRowBySlug($slug);
        if ($row === null) {
            return null;
        }

        return $this->hydrateDetail($row);
    }

    /**
     * @return array<string, mixed>|null
     */
    private function fetchRecipeRowBySlug(string $slug): ?array
    {
        $sql = "SELECT
                    r.id,
                    r.user_id,
                    r.title,
                    r.slug,
                    r.description,
                    r.cover_image_path,
                    r.video_path,
                    r.category_id,
                    c.name AS category_name,
                    c.slug AS category_slug,
                    r.prep_time_minutes,
                    r.cook_time_minutes,
                    r.servings,
                    r.difficulty,
                    r.author_name,
                    r.is_hidden,
                    r.view_count,
                    r.created_at,
                    r.updated_at,
                    COALESCE(r.avg_rating, 0) AS average_rating,
                    r.rating_count AS rating_count
                FROM recipes r
                LEFT JOIN categories c ON c.id = r.category_id
                WHERE r.slug = :slug
                LIMIT 1";

        $stmt = Database::connection()->prepare($sql);
        $stmt->execute(['slug' => $slug]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        return $row ?: null;
    }

    /**
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    private function hydrateDetail(array $row): array
    {
        $pdo = Database::connection();
        $recipeId = (int) $row['id'];

        $ingStmt = $pdo->prepare(
            'SELECT id, name, amount, sort_order
             FROM ingredients
             WHERE recipe_id = :id
             ORDER BY sort_order ASC, id ASC'
        );
        $ingStmt->execute(['id' => $recipeId]);
        $ingredients = $ingStmt->fetchAll(PDO::FETCH_ASSOC);

        $stepStmt = $pdo->prepare(
            'SELECT id, body, sort_order
             FROM steps
             WHERE recipe_id = :id
             ORDER BY sort_order ASC, id ASC'
        );
        $stepStmt->execute(['id' => $recipeId]);
        $steps = $stepStmt->fetchAll(PDO::FETCH_ASSOC);

        $commentCountStmt = $pdo->prepare(
            'SELECT COUNT(*) FROM comments WHERE recipe_id = :id AND is_hidden = 0'
        );
        $commentCountStmt->execute(['id' => $recipeId]);
        $commentCount = (int) $commentCountStmt->fetchColumn();

        return RecipeResource::detail($row, $ingredients, $steps, $commentCount);
    }

    /**
     * Kullanıcının tarifleri (gizli dahil — sahip listesi).
     *
     * @return array{items: list<array<string, mixed>>, page: int, perPage: int, total: int, totalPages: int}
     */
    public function listByUserId(int $userId, int $page): array
    {
        $page = max(1, $page);
        $perPage = self::PER_PAGE;
        $offset = ($page - 1) * $perPage;
        $pdo = Database::connection();

        $countStmt = $pdo->prepare(
            'SELECT COUNT(*) FROM recipes WHERE user_id = :uid'
        );
        $countStmt->execute(['uid' => $userId]);
        $total = (int) $countStmt->fetchColumn();

        $sql = "SELECT
                    r.id,
                    r.user_id,
                    r.title,
                    r.slug,
                    r.cover_image_path,
                    r.video_path,
                    r.category_id,
                    c.name AS category_name,
                    c.slug AS category_slug,
                    r.prep_time_minutes,
                    r.cook_time_minutes,
                    r.servings,
                    r.difficulty,
                    r.is_hidden,
                    r.view_count,
                    r.created_at,
                    r.updated_at,
                    COALESCE(r.avg_rating, 0) AS average_rating,
                    r.rating_count AS rating_count
                FROM recipes r
                LEFT JOIN categories c ON c.id = r.category_id
                WHERE r.user_id = :uid
                ORDER BY r.created_at DESC
                LIMIT {$perPage} OFFSET {$offset}";
        $stmt = $pdo->prepare($sql);
        $stmt->execute(['uid' => $userId]);
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $items = array_map(
            static fn (array $row): array => RecipeResource::summary($row),
            $rows
        );

        return [
            'items' => $items,
            'page' => $page,
            'perPage' => $perPage,
            'total' => $total,
            'totalPages' => $total > 0 ? (int) ceil($total / $perPage) : 0,
        ];
    }
}
