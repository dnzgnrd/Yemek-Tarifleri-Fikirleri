<?php

declare(strict_types=1);

namespace App\Services;

use App\Database;
use App\Repositories\ReportRepository;
use PDO;

final class AdminService
{
    public function __construct(
        private readonly AdminAuth $auth = new AdminAuth(),
        private readonly ReportRepository $reports = new ReportRepository(),
        private readonly RecipeHardDelete $hardDelete = new RecipeHardDelete(),
    ) {
    }

    /**
     * @return array{
     *   items: list<array<string, mixed>>,
     *   page: int,
     *   per_page: int,
     *   total: int,
     *   total_pages: int,
     *   open_count: int
     * }
     */
    public function listReports(int $page, int $perPage, ?string $filter = null): array
    {
        $this->auth->require();

        $allowed = [null, '', 'auto_hidden', 'open'];
        if (!in_array($filter, $allowed, true)) {
            $filter = null;
        }
        if ($filter === '') {
            $filter = null;
        }

        return $this->reports->listPage($page, $perPage, $filter);
    }

    public function hideRecipe(int $id): void
    {
        $this->auth->require();
        $this->setRecipeHidden($id, true);
    }

    public function unhideRecipe(int $id): void
    {
        $this->auth->require();
        $this->unhideTarget('recipe', $id, 'Tarif bulunamadı.');
    }

    public function deleteRecipe(int $id): void
    {
        $this->auth->require();

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT id, cover_image_path, video_path FROM recipes WHERE id = :id LIMIT 1'
        );
        $stmt->execute(['id' => $id]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            throw new NotFoundException('Tarif bulunamadı.');
        }

        $this->hardDelete->deleteRow($row);
    }

    public function hideComment(int $id): void
    {
        $this->auth->require();
        $this->setCommentHidden($id, true);
    }

    public function unhideComment(int $id): void
    {
        $this->auth->require();
        $this->unhideTarget('comment', $id, 'Yorum bulunamadı.');
    }

    public function deleteComment(int $id): void
    {
        $this->auth->require();

        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT id FROM comments WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $id]);
        if (!$stmt->fetchColumn()) {
            throw new NotFoundException('Yorum bulunamadı.');
        }

        $pdo->beginTransaction();
        try {
            $replyStmt = $pdo->prepare('SELECT id FROM comments WHERE parent_id = :pid');
            $replyStmt->execute(['pid' => $id]);
            $ids = array_map(
                static fn (array $r): int => (int) $r['id'],
                $replyStmt->fetchAll(PDO::FETCH_ASSOC),
            );
            $ids[] = $id;

            $placeholders = implode(',', array_fill(0, count($ids), '?'));
            $delReports = $pdo->prepare(
                "DELETE FROM reports WHERE target_type = 'comment' AND target_id IN ({$placeholders})"
            );
            $delReports->execute($ids);

            $del = $pdo->prepare('DELETE FROM comments WHERE id = :id');
            $del->execute(['id' => $id]);
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }

    /**
     * hidden=0 + open→resolved + report_count=0 tek transaction.
     * Zaten görünürse idempotent (yine de open raporları resolved yapar).
     */
    private function unhideTarget(string $targetType, int $id, string $notFoundMsg): void
    {
        $table = $targetType === 'recipe' ? 'recipes' : 'comments';
        $pdo = Database::connection();
        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare(
                "SELECT id, is_hidden FROM {$table} WHERE id = :id LIMIT 1 FOR UPDATE"
            );
            $stmt->execute(['id' => $id]);
            $row = $stmt->fetch(PDO::FETCH_ASSOC);
            if (!$row) {
                $pdo->rollBack();
                throw new NotFoundException($notFoundMsg);
            }

            $upd = $pdo->prepare(
                "UPDATE {$table}
                 SET is_hidden = 0, hidden_at = NULL, report_count = 0
                 WHERE id = :id"
            );
            $upd->execute(['id' => $id]);

            $this->reports->resolveOpenForTarget($targetType, $id);
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }

    private function setRecipeHidden(int $id, bool $hidden): void
    {
        if (!$hidden) {
            $this->unhideTarget('recipe', $id, 'Tarif bulunamadı.');

            return;
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT id FROM recipes WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $id]);
        if (!$stmt->fetchColumn()) {
            throw new NotFoundException('Tarif bulunamadı.');
        }

        $upd = $pdo->prepare(
            'UPDATE recipes
             SET is_hidden = 1, hidden_at = COALESCE(hidden_at, NOW())
             WHERE id = :id'
        );
        $upd->execute(['id' => $id]);
    }

    private function setCommentHidden(int $id, bool $hidden): void
    {
        if (!$hidden) {
            $this->unhideTarget('comment', $id, 'Yorum bulunamadı.');

            return;
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT id FROM comments WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $id]);
        if (!$stmt->fetchColumn()) {
            throw new NotFoundException('Yorum bulunamadı.');
        }

        $upd = $pdo->prepare(
            'UPDATE comments
             SET is_hidden = 1, hidden_at = COALESCE(hidden_at, NOW())
             WHERE id = :id'
        );
        $upd->execute(['id' => $id]);
    }
}
