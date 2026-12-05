<?php

declare(strict_types=1);

namespace App\Repositories;

use App\Database;
use PDO;

final class PasswordResetTokenRepository
{
    /**
     * @return array{token_hash:string,user_id:int,expires_at:string,created_at:string}|null
     */
    public function findByHash(string $tokenHash): ?array
    {
        $stmt = Database::connection()->prepare(
            'SELECT token_hash, user_id, expires_at, created_at
             FROM password_reset_tokens WHERE token_hash = :h LIMIT 1'
        );
        $stmt->execute(['h' => $tokenHash]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        return $row === false ? null : $row;
    }

    public function insert(string $tokenHash, int $userId, string $expiresAtUtc, string $createdAtUtc): void
    {
        $stmt = Database::connection()->prepare(
            'INSERT INTO password_reset_tokens (token_hash, user_id, expires_at, created_at)
             VALUES (:h, :uid, :exp, :c)'
        );
        $stmt->execute([
            'h' => $tokenHash,
            'uid' => $userId,
            'exp' => $expiresAtUtc,
            'c' => $createdAtUtc,
        ]);
    }

    public function deleteByHash(string $tokenHash): void
    {
        $stmt = Database::connection()->prepare(
            'DELETE FROM password_reset_tokens WHERE token_hash = :h'
        );
        $stmt->execute(['h' => $tokenHash]);
    }

    public function deleteAllForUser(int $userId): void
    {
        $stmt = Database::connection()->prepare(
            'DELETE FROM password_reset_tokens WHERE user_id = :uid'
        );
        $stmt->execute(['uid' => $userId]);
    }

    public function deleteExpired(): int
    {
        $stmt = Database::connection()->prepare(
            'DELETE FROM password_reset_tokens WHERE expires_at <= UTC_TIMESTAMP()'
        );
        $stmt->execute();

        return $stmt->rowCount();
    }
}
