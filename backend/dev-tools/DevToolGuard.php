<?php

declare(strict_types=1);

/**
 * Geliştirme betikleri: production'da çalışmaz; tehlikeli işlem için --confirm.
 */
final class DevToolGuard
{
    public static function assertNotProduction(string $envPath): void
    {
        if (!is_file($envPath)) {
            fwrite(STDERR, "FAIL: .env bulunamadı: {$envPath}\n");
            exit(1);
        }
        $env = 'local';
        foreach (file($envPath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [] as $line) {
            $line = trim($line);
            if ($line === '' || str_starts_with($line, '#') || !str_contains($line, '=')) {
                continue;
            }
            [$k, $v] = array_map('trim', explode('=', $line, 2));
            if ($k === 'APP_ENV') {
                $env = strtolower(trim($v, "\"'"));
                break;
            }
        }
        if (in_array($env, ['production', 'prod'], true)) {
            fwrite(STDERR, "FAIL: APP_ENV={$env} — bu betik yalnızca local/geliştirmede çalışır.\n");
            exit(1);
        }
    }

    /** @param list<string> $argv */
    public static function hasConfirm(array $argv): bool
    {
        return in_array('--confirm', $argv, true);
    }

    public static function requireConfirmOrDryRun(bool $confirm, string $actionLabel): void
    {
        if ($confirm) {
            fwrite(STDOUT, "MOD: --confirm → {$actionLabel}\n");

            return;
        }
        fwrite(STDOUT, "MOD: dry-run (silme yok). Gerçekten uygulamak için --confirm ekle.\n");
    }
}
