<?php

declare(strict_types=1);

namespace App\Repositories;

use App\Database;
use PDO;

final class UserRepository
{
    /**
     * @return array{id:int,username:string,username_fold:string,password_hash:string,is_disabled:int}|null
     */
    public function findByFold(string $usernameFold): ?array
    {
        $stmt = Database::connection()->prepare(
            'SELECT id, username, username_fold, password_hash, is_disabled
             FROM users WHERE username_fold = :fold LIMIT 1'
        );
        $stmt->execute(['fold' => $usernameFold]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        return $row === false ? null : $row;
    }

    /**
     * @return array{id:int,username:string,is_disabled:int}|null
     */
    public function findById(int $id): ?array
    {
        $stmt = Database::connection()->prepare(
            'SELECT id, username, is_disabled FROM users WHERE id = :id LIMIT 1'
        );
        $stmt->execute(['id' => $id]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        return $row === false ? null : $row;
    }

    public function existsFold(string $usernameFold): bool
    {
        $stmt = Database::connection()->prepare(
            'SELECT 1 FROM users WHERE username_fold = :fold LIMIT 1'
        );
        $stmt->execute(['fold' => $usernameFold]);

        return (bool) $stmt->fetchColumn();
    }

    public function insert(string $username, string $usernameFold, string $passwordHash): int
    {
        $stmt = Database::connection()->prepare(
            'INSERT INTO users (username, username_fold, password_hash)
             VALUES (:username, :fold, :hash)'
        );
        $stmt->execute([
            'username' => $username,
            'fold' => $usernameFold,
            'hash' => $passwordHash,
        ]);

        return (int) Database::connection()->lastInsertId();
    }
}
