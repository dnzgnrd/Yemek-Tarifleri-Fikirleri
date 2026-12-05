<?php

declare(strict_types=1);

namespace App\Repositories;

use App\Database;
use PDO;

final class SessionRepository
{
    /**
     * @return array{id:string,user_id:int,csrf_token:string,expires_at:string}|null
     */
    public function findValid(string $sessionId): ?array
    {
        $stmt = Database::connection()->prepare(
            'SELECT id, user_id, csrf_token, expires_at
             FROM sessions
             WHERE id = :id AND expires_at > UTC_TIMESTAMP()
             LIMIT 1'
        );
        $stmt->execute(['id' => $sessionId]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        return $row === false ? null : $row;
    }

    public function create(string $sessionId, int $userId, string $csrfToken, string $expiresAtUtc): void
    {
        $stmt = Database::connection()->prepare(
            'INSERT INTO sessions (id, user_id, csrf_token, expires_at)
             VALUES (:id, :uid, :csrf, :exp)'
        );
        $stmt->execute([
            'id' => $sessionId,
            'uid' => $userId,
            'csrf' => $csrfToken,
            'exp' => $expiresAtUtc,
        ]);
    }

    public function delete(string $sessionId): void
    {
        $stmt = Database::connection()->prepare('DELETE FROM sessions WHERE id = :id');
        $stmt->execute(['id' => $sessionId]);
    }

    public function deleteExpired(): int
    {
        $stmt = Database::connection()->prepare(
            'DELETE FROM sessions WHERE expires_at <= UTC_TIMESTAMP()'
        );
        $stmt->execute();

        return $stmt->rowCount();
    }

    public function touchExpiry(string $sessionId, string $expiresAtUtc): void
    {
        $stmt = Database::connection()->prepare(
            'UPDATE sessions SET expires_at = :exp WHERE id = :id'
        );
        $stmt->execute(['exp' => $expiresAtUtc, 'id' => $sessionId]);
    }
}
