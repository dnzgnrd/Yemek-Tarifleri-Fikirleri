<?php

declare(strict_types=1);

namespace App\Repositories;

use App\Database;
use PDO;

final class ReportRepository
{
    /**
     * @return array{id:int, status:string, reason:?string, reason_note:?string}|null
     */
    public function findByReporter(string $targetType, int $targetId, string $reporterHash): ?array
    {
        $stmt = Database::connection()->prepare(
            'SELECT id, status, reason, reason_note FROM reports
             WHERE target_type = :type AND target_id = :tid AND reporter_hash = :hash
             LIMIT 1'
        );
        $stmt->execute([
            'type' => $targetType,
            'tid' => $targetId,
            'hash' => $reporterHash,
        ]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            return null;
        }

        return [
            'id' => (int) $row['id'],
            'status' => (string) $row['status'],
            'reason' => $row['reason'] !== null ? (string) $row['reason'] : null,
            'reason_note' => $row['reason_note'] !== null ? (string) $row['reason_note'] : null,
        ];
    }

    /** @deprecated exists → findByReporter; A1 uyumu için bırakıldı */
    public function exists(string $targetType, int $targetId, string $reporterHash): bool
    {
        return $this->findByReporter($targetType, $targetId, $reporterHash) !== null;
    }

    public function insert(
        string $targetType,
        int $targetId,
        ?string $reason,
        ?string $reasonNote,
        string $reporterHash,
        string $status = 'open',
    ): int {
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'INSERT INTO reports (target_type, target_id, reason, reason_note, reporter_hash, status)
             VALUES (:type, :tid, :reason, :note, :hash, :status)'
        );
        $stmt->execute([
            'type' => $targetType,
            'tid' => $targetId,
            'reason' => $reason,
            'note' => $reasonNote,
            'hash' => $reporterHash,
            'status' => $status,
        ]);

        return (int) $pdo->lastInsertId();
    }

    public function reopen(
        int $id,
        ?string $reason,
        ?string $reasonNote,
    ): void {
        $stmt = Database::connection()->prepare(
            'UPDATE reports
             SET status = \'open\', reason = :reason, reason_note = :note, created_at = CURRENT_TIMESTAMP
             WHERE id = :id'
        );
        $stmt->execute([
            'id' => $id,
            'reason' => $reason,
            'note' => $reasonNote,
        ]);
    }

    public function updateOpenReason(int $id, ?string $reason, ?string $reasonNote): void
    {
        $stmt = Database::connection()->prepare(
            'UPDATE reports SET reason = :reason, reason_note = :note WHERE id = :id AND status = \'open\''
        );
        $stmt->execute([
            'id' => $id,
            'reason' => $reason,
            'note' => $reasonNote,
        ]);
    }

    public function countOpen(string $targetType, int $targetId): int
    {
        $stmt = Database::connection()->prepare(
            'SELECT COUNT(DISTINCT reporter_hash) FROM reports
             WHERE target_type = :type AND target_id = :tid AND status = \'open\''
        );
        $stmt->execute(['type' => $targetType, 'tid' => $targetId]);

        return (int) $stmt->fetchColumn();
    }

    public function resolveOpenForTarget(string $targetType, int $targetId): int
    {
        $stmt = Database::connection()->prepare(
            'UPDATE reports SET status = \'resolved\'
             WHERE target_type = :type AND target_id = :tid AND status = \'open\''
        );
        $stmt->execute(['type' => $targetType, 'tid' => $targetId]);

        return $stmt->rowCount();
    }

    public function countOpenGlobal(): int
    {
        return (int) Database::connection()
            ->query('SELECT COUNT(*) FROM reports WHERE status = \'open\'')
            ->fetchColumn();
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
    public function listPage(int $page, int $perPage, ?string $filter = null): array
    {
        $pdo = Database::connection();
        $page = max(1, $page);
        $perPage = min(50, max(1, $perPage));
        $offset = ($page - 1) * $perPage;

        $where = '1=1';
        if ($filter === 'auto_hidden') {
            $where = '((r.target_type = \'recipe\' AND rec.is_hidden = 1)
                   OR (r.target_type = \'comment\' AND c.is_hidden = 1))';
        } elseif ($filter === 'open') {
            $where = 'r.status = \'open\'';
        }

        $total = (int) $pdo->query(
            "SELECT COUNT(*) FROM reports r
             LEFT JOIN recipes rec ON r.target_type = 'recipe' AND r.target_id = rec.id
             LEFT JOIN comments c ON r.target_type = 'comment' AND r.target_id = c.id
             WHERE {$where}"
        )->fetchColumn();

        $stmt = $pdo->prepare(
            "SELECT
                r.id,
                r.target_type,
                r.target_id,
                r.reason,
                r.reason_note,
                r.status,
                r.created_at,
                CASE
                  WHEN r.target_type = 'recipe' THEN rec.title
                  WHEN r.target_type = 'comment' THEN LEFT(c.body, 120)
                  ELSE NULL
                END AS target_summary,
                CASE
                  WHEN r.target_type = 'recipe' THEN rec.slug
                  WHEN r.target_type = 'comment' THEN rec2.slug
                  ELSE NULL
                END AS target_slug,
                CASE
                  WHEN r.target_type = 'recipe' THEN rec.report_count
                  WHEN r.target_type = 'comment' THEN c.report_count
                  ELSE NULL
                END AS report_count,
                CASE
                  WHEN r.target_type = 'recipe' THEN rec.is_hidden
                  WHEN r.target_type = 'comment' THEN c.is_hidden
                  ELSE NULL
                END AS is_hidden,
                CASE
                  WHEN r.target_type = 'comment' THEN c.recipe_id
                  ELSE NULL
                END AS recipe_id
             FROM reports r
             LEFT JOIN recipes rec
               ON r.target_type = 'recipe' AND r.target_id = rec.id
             LEFT JOIN comments c
               ON r.target_type = 'comment' AND r.target_id = c.id
             LEFT JOIN recipes rec2
               ON c.recipe_id = rec2.id
             WHERE {$where}
             ORDER BY r.created_at DESC, r.id DESC
             LIMIT :limit OFFSET :offset"
        );
        $stmt->bindValue('limit', $perPage, PDO::PARAM_INT);
        $stmt->bindValue('offset', $offset, PDO::PARAM_INT);
        $stmt->execute();
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $items = [];
        foreach ($rows as $row) {
            $items[] = [
                'id' => (int) $row['id'],
                'target_type' => $row['target_type'],
                'target_id' => (int) $row['target_id'],
                'reason' => $row['reason'],
                'reason_note' => $row['reason_note'],
                'status' => $row['status'],
                'created_at' => $row['created_at'],
                'target_summary' => $row['target_summary'],
                'target_slug' => $row['target_slug'],
                'report_count' => $row['report_count'] !== null ? (int) $row['report_count'] : null,
                'is_hidden' => $row['is_hidden'] !== null ? (int) $row['is_hidden'] === 1 : null,
                'recipe_id' => $row['recipe_id'] !== null ? (int) $row['recipe_id'] : null,
            ];
        }

        return [
            'items' => $items,
            'page' => $page,
            'per_page' => $perPage,
            'total' => $total,
            'total_pages' => $total > 0 ? (int) ceil($total / $perPage) : 0,
            'open_count' => $this->countOpenGlobal(),
        ];
    }
}
