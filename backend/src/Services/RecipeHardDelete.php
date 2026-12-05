<?php

declare(strict_types=1);

namespace App\Services;

use App\Database;
use App\Support\UploadPath;
use PDO;

/**
 * Tarif + ilişkili satırlar + uploads dosyalarını kalıcı siler.
 * Edit-token ve admin silme yolları bunu paylaşır.
 */
final class RecipeHardDelete
{
    /**
     * @param array{id: int|string, cover_image_path?: mixed, video_path?: mixed} $recipe
     */
    public function deleteRow(array $recipe): void
    {
        $recipeId = (int) $recipe['id'];
        $cover = isset($recipe['cover_image_path']) && is_string($recipe['cover_image_path'])
            ? $recipe['cover_image_path']
            : null;
        $video = isset($recipe['video_path']) && is_string($recipe['video_path'])
            ? $recipe['video_path']
            : null;

        $pdo = Database::connection();
        $pdo->beginTransaction();
        try {
            $this->deleteRelatedReports($pdo, $recipeId);

            // FK cascade: ingredients, steps, ratings, comments (+ yanıtlar)
            $stmt = $pdo->prepare('DELETE FROM recipes WHERE id = :id');
            $stmt->execute(['id' => $recipeId]);
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        if ($cover !== null && $cover !== '') {
            UploadPath::deleteIfExists($cover);
            CoverUploader::deleteThumbsForCover($cover);
        }
        UploadPath::deleteIfExists($video);
    }

    private function deleteRelatedReports(PDO $pdo, int $recipeId): void
    {
        $commentIdsStmt = $pdo->prepare('SELECT id FROM comments WHERE recipe_id = :rid');
        $commentIdsStmt->execute(['rid' => $recipeId]);
        $commentIds = array_map(
            static fn (array $r): int => (int) $r['id'],
            $commentIdsStmt->fetchAll(PDO::FETCH_ASSOC),
        );

        if ($commentIds !== []) {
            $placeholders = implode(',', array_fill(0, count($commentIds), '?'));
            $delCommentReports = $pdo->prepare(
                "DELETE FROM reports WHERE target_type = 'comment' AND target_id IN ({$placeholders})"
            );
            $delCommentReports->execute($commentIds);
        }

        $delRecipeReports = $pdo->prepare(
            "DELETE FROM reports WHERE target_type = 'recipe' AND target_id = :id"
        );
        $delRecipeReports->execute(['id' => $recipeId]);
    }
}
