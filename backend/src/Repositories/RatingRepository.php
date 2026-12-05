<?php

declare(strict_types=1);

namespace App\Repositories;

use App\Database;
use PDO;

final class RatingRepository
{
    /**
     * @return array{avg_rating: float|null, rating_count: int, your_score: int}
     */
    public function upsertAndRefresh(int $recipeId, string $voterHash, int $score): array
    {
        $pdo = Database::connection();
        $pdo->beginTransaction();

        try {
            $existing = $pdo->prepare(
                'SELECT id, score FROM ratings
                 WHERE recipe_id = :rid AND voter_hash = :vh
                 LIMIT 1
                 FOR UPDATE'
            );
            $existing->execute(['rid' => $recipeId, 'vh' => $voterHash]);
            $row = $existing->fetch(PDO::FETCH_ASSOC);

            if ($row) {
                $upd = $pdo->prepare(
                    'UPDATE ratings SET score = :score WHERE id = :id'
                );
                $upd->execute([
                    'score' => $score,
                    'id' => (int) $row['id'],
                ]);
            } else {
                $ins = $pdo->prepare(
                    'INSERT INTO ratings (recipe_id, score, voter_hash)
                     VALUES (:rid, :score, :vh)'
                );
                $ins->execute([
                    'rid' => $recipeId,
                    'score' => $score,
                    'vh' => $voterHash,
                ]);
            }

            $agg = $pdo->prepare(
                'SELECT AVG(score) AS avg_score, COUNT(*) AS cnt
                 FROM ratings WHERE recipe_id = :rid'
            );
            $agg->execute(['rid' => $recipeId]);
            $stats = $agg->fetch(PDO::FETCH_ASSOC) ?: ['avg_score' => null, 'cnt' => 0];
            $count = (int) $stats['cnt'];
            $avg = $count > 0 ? round((float) $stats['avg_score'], 2) : null;

            $recipeUpd = $pdo->prepare(
                'UPDATE recipes
                 SET avg_rating = :avg, rating_count = :cnt
                 WHERE id = :rid'
            );
            $recipeUpd->execute([
                'avg' => $avg,
                'cnt' => $count,
                'rid' => $recipeId,
            ]);

            $pdo->commit();

            return [
                'avg_rating' => $avg,
                'rating_count' => $count,
                'your_score' => $score,
            ];
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }

    public function findScore(int $recipeId, string $voterHash): ?int
    {
        $stmt = Database::connection()->prepare(
            'SELECT score FROM ratings
             WHERE recipe_id = :rid AND voter_hash = :vh
             LIMIT 1'
        );
        $stmt->execute(['rid' => $recipeId, 'vh' => $voterHash]);
        $score = $stmt->fetchColumn();

        return $score === false ? null : (int) $score;
    }
}
