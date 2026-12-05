<?php

declare(strict_types=1);

namespace App\Services;

use App\Database;
use PDO;

final class RateLimiter
{
    /**
     * @return array{allowed: bool, retryAfter: int}
     */
    public function status(string $actionKey, string $clientHash, int $maxHits, int $windowSeconds): array
    {
        $pdo = Database::connection();
        $now = time();

        $stmt = $pdo->prepare(
            'SELECT hit_count, UNIX_TIMESTAMP(window_started_at) AS started_ts
             FROM rate_limits
             WHERE action_key = :action AND client_hash = :hash
             LIMIT 1'
        );
        $stmt->execute([
            'action' => $actionKey,
            'hash' => $clientHash,
        ]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$row) {
            return ['allowed' => true, 'retryAfter' => 0];
        }

        $started = (int) ($row['started_ts'] ?? $now);
        $elapsed = max(0, $now - $started);

        if ($elapsed >= $windowSeconds) {
            return ['allowed' => true, 'retryAfter' => 0];
        }

        if ((int) $row['hit_count'] >= $maxHits) {
            return ['allowed' => false, 'retryAfter' => max(1, $windowSeconds - $elapsed)];
        }

        return ['allowed' => true, 'retryAfter' => 0];
    }

    /**
     * Atomik hak tüketimi. Anahtar başına named lock + sayaç güncelleme.
     */
    public function consume(
        string $actionKey,
        string $clientHash,
        int $maxHits,
        int $windowSeconds,
        string $message = 'Çok fazla istek. Lütfen daha sonra tekrar deneyin.',
    ): void {
        $pdo = Database::connection();
        $now = time();
        $lockName = 'tarifler_rl_' . hash('sha256', $actionKey . "\0" . $clientHash);

        $got = $pdo->prepare('SELECT GET_LOCK(:name, 5)');
        $got->execute(['name' => $lockName]);
        if ((int) $got->fetchColumn() !== 1) {
            throw new RateLimitException(1, $message);
        }

        try {
            $stmt = $pdo->prepare(
                'SELECT id, hit_count, UNIX_TIMESTAMP(window_started_at) AS started_ts
                 FROM rate_limits
                 WHERE action_key = :action AND client_hash = :hash
                 LIMIT 1'
            );
            $stmt->execute([
                'action' => $actionKey,
                'hash' => $clientHash,
            ]);
            $row = $stmt->fetch(PDO::FETCH_ASSOC);

            if (!$row) {
                $ins = $pdo->prepare(
                    'INSERT INTO rate_limits (action_key, client_hash, hit_count, window_started_at)
                     VALUES (:action, :hash, 1, FROM_UNIXTIME(:started))'
                );
                $ins->execute([
                    'action' => $actionKey,
                    'hash' => $clientHash,
                    'started' => $now,
                ]);
                return;
            }

            $started = (int) ($row['started_ts'] ?? $now);
            $elapsed = max(0, $now - $started);
            $id = (int) $row['id'];

            if ($elapsed >= $windowSeconds) {
                $upd = $pdo->prepare(
                    'UPDATE rate_limits
                     SET hit_count = 1, window_started_at = FROM_UNIXTIME(:started)
                     WHERE id = :id'
                );
                $upd->execute(['started' => $now, 'id' => $id]);
                return;
            }

            $count = (int) ($row['hit_count'] ?? 0);
            if ($count >= $maxHits) {
                throw new RateLimitException(max(1, $windowSeconds - $elapsed), $message);
            }

            $upd = $pdo->prepare(
                'UPDATE rate_limits SET hit_count = hit_count + 1 WHERE id = :id'
            );
            $upd->execute(['id' => $id]);
        } finally {
            $rel = $pdo->prepare('SELECT RELEASE_LOCK(:name)');
            $rel->execute(['name' => $lockName]);
        }
    }

    public function hit(string $actionKey, string $clientHash, int $windowSeconds): void
    {
        // Başarısız deneme kaydı: limit kontrolsüz artırma (consume ile atomik alternatif mevcut)
        $this->consume($actionKey, $clientHash, PHP_INT_MAX, $windowSeconds);
    }
}
