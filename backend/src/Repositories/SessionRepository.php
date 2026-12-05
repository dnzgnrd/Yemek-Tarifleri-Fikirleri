<?php

declare(strict_types=1);

namespace App\Repositories;

use App\Database;
use PDO;

final class SessionRepository
{
    /**
     * @return array{id_hash:string,user_id:int,csrf_token:string,created_at:string,last_seen_at:string,expires_at:string}|null
     */
    public function findByHash(string $idHash): ?array
    {
        $stmt = Database::connection()->prepare(
            'SELECT id_hash, user_id, csrf_token, created_at, last_seen_at, expires_at
             FROM sessions WHERE id_hash = :h LIMIT 1'
        );
        $stmt->execute(['h' => $idHash]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        return $row === false ? null : $row;
    }

    public function create(
        string $idHash,
        int $userId,
        string $csrfToken,
        string $createdAtUtc,
        string $lastSeenAtUtc,
        string $expiresAtUtc,
    ): void {
        $stmt = Database::connection()->prepare(
            'INSERT INTO sessions (id_hash, user_id, csrf_token, created_at, last_seen_at, expires_at)
             VALUES (:h, :uid, :csrf, :c, :ls, :exp)'
        );
        $stmt->execute([
            'h' => $idHash,
            'uid' => $userId,
            'csrf' => $csrfToken,
            'c' => $createdAtUtc,
            'ls' => $lastSeenAtUtc,
            'exp' => $expiresAtUtc,
        ]);
    }

    public function deleteByHash(string $idHash): void
    {
        $stmt = Database::connection()->prepare(
            'DELETE FROM sessions WHERE id_hash = :h'
        );
        $stmt->execute(['h' => $idHash]);
    }

    public function deleteAllForUser(int $userId): void
    {
        $stmt = Database::connection()->prepare(
            'DELETE FROM sessions WHERE user_id = :uid'
        );
        $stmt->execute(['uid' => $userId]);
    }

    public function touch(string $idHash, string $lastSeenAtUtc): void
    {
        $stmt = Database::connection()->prepare(
            'UPDATE sessions SET last_seen_at = :ls WHERE id_hash = :h'
        );
        $stmt->execute(['ls' => $lastSeenAtUtc, 'h' => $idHash]);
    }

    public function deleteExpired(): int
    {
        $stmt = Database::connection()->prepare(
            'DELETE FROM sessions WHERE expires_at <= UTC_TIMESTAMP()'
        );
        $stmt->execute();

        return $stmt->rowCount();
    }
}
