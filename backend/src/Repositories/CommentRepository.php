<?php

declare(strict_types=1);

namespace App\Repositories;

use App\Database;
use App\Resources\CommentResource;
use PDO;

final class CommentRepository
{
    /**
     * @return array{items: list<array<string, mixed>>, page: int, per_page: int, total: int, total_pages: int}
     */
    public function listForRecipe(int $recipeId, int $page, int $perPage): array
    {
        $pdo = Database::connection();
        $page = max(1, $page);
        $perPage = min(50, max(1, $perPage));
        $offset = ($page - 1) * $perPage;

        $countStmt = $pdo->prepare(
            'SELECT COUNT(*) FROM comments
             WHERE recipe_id = :rid AND is_hidden = 0 AND parent_id IS NULL'
        );
        $countStmt->execute(['rid' => $recipeId]);
        $total = (int) $countStmt->fetchColumn();

        $stmt = $pdo->prepare(
            'SELECT id, parent_id, author_name, body, created_at
             FROM comments
             WHERE recipe_id = :rid AND is_hidden = 0 AND parent_id IS NULL
             ORDER BY created_at DESC, id DESC
             LIMIT :limit OFFSET :offset'
        );
        $stmt->bindValue('rid', $recipeId, PDO::PARAM_INT);
        $stmt->bindValue('limit', $perPage, PDO::PARAM_INT);
        $stmt->bindValue('offset', $offset, PDO::PARAM_INT);
        $stmt->execute();
        $parents = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $parentIds = array_map(static fn (array $r): int => (int) $r['id'], $parents);
        $repliesByParent = [];

        if ($parentIds !== []) {
            $placeholders = implode(',', array_fill(0, count($parentIds), '?'));
            $replySql = "SELECT id, parent_id, author_name, body, created_at
                         FROM comments
                         WHERE recipe_id = ? AND is_hidden = 0 AND parent_id IN ({$placeholders})
                         ORDER BY created_at ASC, id ASC";
            $replyStmt = $pdo->prepare($replySql);
            $replyStmt->execute([$recipeId, ...$parentIds]);
            foreach ($replyStmt->fetchAll(PDO::FETCH_ASSOC) as $reply) {
                $pid = (int) $reply['parent_id'];
                $repliesByParent[$pid][] = $reply;
            }
        }

        $items = [];
        foreach ($parents as $parent) {
            $pid = (int) $parent['id'];
            $items[] = CommentResource::item($parent, $repliesByParent[$pid] ?? []);
        }

        return [
            'items' => $items,
            'page' => $page,
            'per_page' => $perPage,
            'total' => $total,
            'total_pages' => $total > 0 ? (int) ceil($total / $perPage) : 0,
        ];
    }

    public function countVisibleForRecipe(int $recipeId): int
    {
        $stmt = Database::connection()->prepare(
            'SELECT COUNT(*) FROM comments WHERE recipe_id = :rid AND is_hidden = 0'
        );
        $stmt->execute(['rid' => $recipeId]);

        return (int) $stmt->fetchColumn();
    }

    /**
     * @return array<string, mixed>|null
     */
    public function findVisibleTopLevel(int $commentId, int $recipeId): ?array
    {
        $stmt = Database::connection()->prepare(
            'SELECT id, parent_id, recipe_id, is_hidden
             FROM comments
             WHERE id = :id AND recipe_id = :rid
             LIMIT 1'
        );
        $stmt->execute(['id' => $commentId, 'rid' => $recipeId]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$row || (int) $row['is_hidden'] === 1 || $row['parent_id'] !== null) {
            return null;
        }

        return $row;
    }

    public function hasDuplicateBody(int $recipeId, string $ipHash, string $body): bool
    {
        $stmt = Database::connection()->prepare(
            'SELECT 1 FROM comments
             WHERE recipe_id = :rid AND ip_hash = :ip AND body = :body
             LIMIT 1'
        );
        $stmt->execute([
            'rid' => $recipeId,
            'ip' => $ipHash,
            'body' => $body,
        ]);

        return (bool) $stmt->fetchColumn();
    }

    /**
     * @return array<string, mixed>
     */
    public function create(
        int $recipeId,
        ?int $parentId,
        string $authorName,
        string $body,
        string $ipHash,
    ): array {
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'INSERT INTO comments (recipe_id, parent_id, author_name, body, ip_hash, is_hidden)
             VALUES (:rid, :parent, :author, :body, :ip, 0)'
        );
        $stmt->execute([
            'rid' => $recipeId,
            'parent' => $parentId,
            'author' => $authorName,
            'body' => $body,
            'ip' => $ipHash,
        ]);

        $id = (int) $pdo->lastInsertId();
        $get = $pdo->prepare(
            'SELECT id, parent_id, author_name, body, created_at
             FROM comments WHERE id = :id LIMIT 1'
        );
        $get->execute(['id' => $id]);
        $row = $get->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            throw new \RuntimeException('Yorum oluşturulduktan sonra okunamadı.');
        }

        return CommentResource::item($row);
    }
}
