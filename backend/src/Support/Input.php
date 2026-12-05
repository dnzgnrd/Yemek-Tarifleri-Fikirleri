<?php

declare(strict_types=1);

namespace App\Support;

use App\Services\ValidationException;

/**
 * Query / JSON alanlarında string beklenen değerler için merkezi doğrulama.
 * Dizi veya yanlış tip → 422 (TypeError'a düşmeden).
 */
final class Input
{
    /**
     * @throws ValidationException
     */
    public static function queryString(string $key, string $default = ''): string
    {
        if (!array_key_exists($key, $_GET)) {
            return $default;
        }

        return self::asString($_GET[$key], $key);
    }

    /**
     * Sayfa / limit gibi sayısal query: string veya int kabul; dizi → 422.
     *
     * @throws ValidationException
     */
    public static function queryInt(string $key, int $default): int
    {
        if (!array_key_exists($key, $_GET)) {
            return $default;
        }
        $raw = $_GET[$key];
        if (is_int($raw)) {
            return $raw;
        }
        if (is_string($raw) && $raw !== '' && ctype_digit($raw)) {
            return (int) $raw;
        }
        if (is_string($raw) && preg_match('/^-?\d+$/', $raw) === 1) {
            return (int) $raw;
        }

        throw new ValidationException([
            $key => self::typeMessage($key),
        ]);
    }

    /**
     * @throws ValidationException
     */
    public static function asString(mixed $value, string $field): string
    {
        if ($value === null) {
            return '';
        }
        if (is_string($value)) {
            return $value;
        }

        throw new ValidationException([
            $field => self::typeMessage($field),
        ]);
    }

    /**
     * JSON gövde alanı: yoksa default; varsa string olmalı.
     *
     * @param array<string, mixed> $input
     * @throws ValidationException
     */
    public static function bodyString(array $input, string $field, string $default = ''): string
    {
        if (!array_key_exists($field, $input)) {
            return $default;
        }

        return self::asString($input[$field], $field);
    }

    private static function typeMessage(string $field): string
    {
        return sprintf('%s parametresi metin (string) olmalı.', $field);
    }
}
