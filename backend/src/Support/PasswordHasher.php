<?php

declare(strict_types=1);

namespace App\Support;

/**
 * Argon2id tercih; yoksa bcrypt (max 72 bayt).
 */
final class PasswordHasher
{
    public const BCRYPT_MAX_BYTES = 72;

    public static function hash(string $password): string
    {
        self::assertLength($password);

        if (defined('PASSWORD_ARGON2ID')) {
            $hash = password_hash($password, PASSWORD_ARGON2ID);
        } else {
            $hash = password_hash($password, PASSWORD_BCRYPT);
        }

        if ($hash === false) {
            throw new \RuntimeException('password_hash failed');
        }

        return $hash;
    }

    public static function verify(string $password, string $hash): bool
    {
        return password_verify($password, $hash);
    }

    /** Zamanlama eşitleme: sabit geçerli bcrypt örneği üzerinde verify. */
    public static function dummyVerify(string $password): void
    {
        // "password" için bilinen bcrypt (yalnızca timing; sonuç yok sayılır)
        $dummy = '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi';
        password_verify($password, $dummy);
    }

    public static function assertLength(string $password): void
    {
        $len = strlen($password);
        if ($len < 8) {
            throw new \InvalidArgumentException('short');
        }
        if (!defined('PASSWORD_ARGON2ID') && $len > self::BCRYPT_MAX_BYTES) {
            throw new \InvalidArgumentException('long');
        }
        if ($len > 128) {
            throw new \InvalidArgumentException('long');
        }
    }
}
