<?php

declare(strict_types=1);

namespace App\Support;

final class UploadPath
{
    /**
     * Göreli yolu sanitize edip uploads altına birleştirir (1. katman: .. ve \ temizliği).
     */
    public static function absolute(string $relativePath): string
    {
        $relativePath = ltrim(str_replace(['\\', '..'], ['/', ''], $relativePath), '/');

        return dirname(__DIR__, 2) . '/public/uploads/' . $relativePath;
    }

    public static function deleteIfExists(?string $relativePath): void
    {
        if ($relativePath === null || $relativePath === '') {
            return;
        }

        $safe = self::resolveInsideUploads($relativePath);
        if ($safe === null) {
            return;
        }

        if (is_file($safe)) {
            clearstatcache(true, $safe);
            if (!@unlink($safe) && is_file($safe)) {
                // Windows kilit: kısa gecikmeyle bir kez daha dene
                usleep(50_000);
                clearstatcache(true, $safe);
                @unlink($safe);
            }
        }
    }

    /**
     * 2. katman: realpath ile uploads kökünün altında olduğunu doğrula.
     * Yoksa / dışarıdaysa null döner, uyarı loglar (çağıran sessizce atlar).
     */
    public static function resolveInsideUploads(string $relativePath): ?string
    {
        if ($relativePath === '' || str_contains($relativePath, "\0")) {
            error_log('[tarifler] UploadPath: geçersiz yol (boş veya NUL), işlem atlandı');
            return null;
        }

        $uploadsRoot = realpath(dirname(__DIR__, 2) . '/public/uploads');
        if ($uploadsRoot === false) {
            error_log('[tarifler] UploadPath: uploads klasörü çözülemedi, işlem atlandı');
            return null;
        }

        $candidate = self::absolute($relativePath);
        if (str_contains($candidate, "\0")) {
            error_log('[tarifler] UploadPath: çözülen yolda NUL, işlem atlandı');
            return null;
        }

        $real = @realpath($candidate);
        if ($real === false) {
            error_log('[tarifler] UploadPath: dosya yok veya yol çözülemedi, işlem atlandı');
            return null;
        }

        // Önek tuzağı: "uploads-evil" eşleşmesin diye ayırıcı zorunlu
        $prefix = $uploadsRoot . DIRECTORY_SEPARATOR;
        if (!str_starts_with($real, $prefix)) {
            error_log('[tarifler] UploadPath: yol uploads dışında, işlem atlandı: (redacted)');
            return null;
        }

        return $real;
    }
}
