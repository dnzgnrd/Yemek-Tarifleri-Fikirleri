<?php

declare(strict_types=1);

namespace App;

final class Config
{
    /** @var array<string, string> */
    private static array $values = [];

    private static bool $loaded = false;

    public static function load(string $envPath): void
    {
        // Her istekte yeniden oku: Apache worker içinde eski .env değerleri kalmasın.
        self::$values = [];

        if (!is_file($envPath)) {
            throw new \RuntimeException('.env dosyası bulunamadı: ' . $envPath);
        }

        $lines = file($envPath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        if ($lines === false) {
            throw new \RuntimeException('.env okunamadı');
        }

        foreach ($lines as $line) {
            $line = trim($line);
            if ($line === '' || str_starts_with($line, '#')) {
                continue;
            }

            $pos = strpos($line, '=');
            if ($pos === false) {
                continue;
            }

            $key = trim(substr($line, 0, $pos));
            $value = trim(substr($line, $pos + 1));
            $value = trim($value, "\"'");

            self::$values[$key] = $value;
            $_ENV[$key] = $value;
        }

        self::$loaded = true;
    }

    public static function get(string $key, ?string $default = null): ?string
    {
        return self::$values[$key] ?? $default;
    }

    public static function require(string $key): string
    {
        $value = self::get($key);
        if ($value === null || $value === '') {
            throw new \RuntimeException("Eksik yapılandırma: {$key}");
        }

        return $value;
    }

    public static function int(string $key, int $default): int
    {
        $raw = self::get($key);
        if ($raw === null || $raw === '') {
            return $default;
        }
        if (!is_numeric($raw)) {
            return $default;
        }

        return (int) $raw;
    }

    /**
     * Rapor otomatik gizleme eşiği. Geçersiz / boş / 0 / negatif → 3. Min geçerli: 1.
     */
    public static function reportAutoHideThreshold(): int
    {
        $raw = self::get('REPORT_AUTO_HIDE_THRESHOLD');
        if ($raw === null || trim($raw) === '' || !is_numeric($raw)) {
            return 3;
        }
        $n = (int) $raw;

        return $n >= 1 ? $n : 3;
    }

    /**
     * Ayrıntılı hata mesajı: yalnızca APP_ENV=local VE APP_DEBUG=1/true.
     */
    public static function showDetailedErrors(): bool
    {
        $env = strtolower(trim(self::get('APP_ENV', 'local') ?? 'local'));
        if ($env !== 'local') {
            return false;
        }
        $debug = strtolower(trim(self::get('APP_DEBUG', '0') ?? '0'));

        return in_array($debug, ['1', 'true', 'yes', 'on'], true);
    }

    /**
     * Üretimde zayıf secret ve açık debug ile ayağa kalkmayı engeller.
     * Yerel (APP_ENV=local) etkilenmez.
     */
    public static function assertProductionHardening(): void
    {
        $env = strtolower(trim(self::get('APP_ENV', 'local') ?? 'local'));
        if ($env !== 'production' && $env !== 'prod') {
            return;
        }

        $debug = strtolower(trim(self::get('APP_DEBUG', 'false') ?? 'false'));
        if ($debug === 'true' || $debug === '1' || $debug === 'yes' || $debug === 'on') {
            throw new \RuntimeException(
                'Üretimde APP_DEBUG kapalı olmalı (false). .env dosyasını kontrol et.',
            );
        }

        foreach (['ADMIN_TOKEN', 'RATING_SALT'] as $key) {
            $value = trim(self::get($key, '') ?? '');
            if ($value === '' || str_starts_with(strtolower($value), 'change-me')) {
                throw new \RuntimeException(
                    "Üretimde {$key} güçlü ve benzersiz olmalı; 'change-me' ile başlayan örnek değerler kabul edilmez.",
                );
            }
            if ($key === 'RATING_SALT' && strlen($value) < 32) {
                throw new \RuntimeException(
                    'Üretimde RATING_SALT en az 32 karakter rastgele olmalı; sonradan değiştirme (hash uyumu bozulur).',
                );
            }
        }
    }
}
