<?php

declare(strict_types=1);

namespace App\Repositories;

use App\Database;
use PDO;

final class UserRepository
{
    /**
     * @return array{id:int,username:string,email:?string,password_hash:string,is_disabled:int}|null
     */
    public function findByUsername(string $username): ?array
    {
        $stmt = Database::connection()->prepare(
            'SELECT id, username, email, password_hash, is_disabled
             FROM users WHERE username = :u LIMIT 1'
        );
        $stmt->execute(['u' => $username]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        return $row === false ? null : $row;
    }

    /**
     * @return array{id:int,username:string,email:?string,password_hash:string,is_disabled:int}|null
     */
    public function findByEmail(string $email): ?array
    {
        $stmt = Database::connection()->prepare(
            'SELECT id, username, email, password_hash, is_disabled
             FROM users WHERE email = :e LIMIT 1'
        );
        $stmt->execute(['e' => $email]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        return $row === false ? null : $row;
    }

    /**
     * @return array{id:int,username:string,email:?string,is_disabled:int}|null
     */
    public function findById(int $id): ?array
    {
        $stmt = Database::connection()->prepare(
            'SELECT id, username, email, is_disabled FROM users WHERE id = :id LIMIT 1'
        );
        $stmt->execute(['id' => $id]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        return $row === false ? null : $row;
    }

    /**
     * @return array{id:int,username:string,email:?string,password_hash:string,is_disabled:int}|null
     */
    public function findAuthById(int $id): ?array
    {
        $stmt = Database::connection()->prepare(
            'SELECT id, username, email, password_hash, is_disabled
             FROM users WHERE id = :id LIMIT 1'
        );
        $stmt->execute(['id' => $id]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        return $row === false ? null : $row;
    }

    public function existsUsername(string $username): bool
    {
        $stmt = Database::connection()->prepare(
            'SELECT 1 FROM users WHERE username = :u LIMIT 1'
        );
        $stmt->execute(['u' => $username]);

        return (bool) $stmt->fetchColumn();
    }

    public function existsEmail(string $email): bool
    {
        $stmt = Database::connection()->prepare(
            'SELECT 1 FROM users WHERE email = :e LIMIT 1'
        );
        $stmt->execute(['e' => $email]);

        return (bool) $stmt->fetchColumn();
    }

    public function insert(string $username, string $passwordHash, ?string $email = null): int
    {
        $stmt = Database::connection()->prepare(
            'INSERT INTO users (username, email, password_hash, is_disabled)
             VALUES (:u, :email, :hash, 0)'
        );
        $stmt->execute([
            'u' => $username,
            'email' => $email,
            'hash' => $passwordHash,
        ]);

        return (int) Database::connection()->lastInsertId();
    }

    public function updatePasswordHash(int $userId, string $passwordHash): void
    {
        $stmt = Database::connection()->prepare(
            'UPDATE users SET password_hash = :hash WHERE id = :id'
        );
        $stmt->execute(['hash' => $passwordHash, 'id' => $userId]);
    }

    public function updateEmail(int $userId, string $email): void
    {
        $stmt = Database::connection()->prepare(
            'UPDATE users SET email = :email WHERE id = :id'
        );
        $stmt->execute(['email' => $email, 'id' => $userId]);
    }

    public function deleteAllSessionsForUser(int $userId): void
    {
        $stmt = Database::connection()->prepare(
            'DELETE FROM sessions WHERE user_id = :uid'
        );
        $stmt->execute(['uid' => $userId]);
    }
}
