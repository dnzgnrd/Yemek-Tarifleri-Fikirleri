<?php

declare(strict_types=1);

namespace App;

/**
 * Tek satır JSON error_log. Token / parola / ham IP / çerez / gövde yazılmaz.
 * Varsayılan hedef: PHP/Apache error log (DocumentRoot dışında; web'den erişilemez).
 */
final class Log
{
    private const MESSAGE_MAX = 300;

    /**
     * @param array<string, mixed> $context
     */
    public static function error(\Throwable $e, array $context = []): void
    {
        self::write('error', $e, $context);
    }

    /**
     * @param array<string, mixed> $context
     */
    public static function warning(string $message, array $context = []): void
    {
        $payload = self::basePayload('warning');
        $payload['message'] = self::truncate($message);
        foreach ($context as $k => $v) {
            if (self::isSafeContextKey((string) $k)) {
                $payload[$k] = $v;
            }
        }
        error_log(json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{"error":"log_encode_failed"}');
    }

    /**
     * @param array<string, mixed> $context
     */
    private static function write(string $level, \Throwable $e, array $context): void
    {
        $payload = self::basePayload($level);
        $payload['exception'] = $e::class;
        $payload['message'] = self::truncate($e->getMessage());
        $payload['file'] = self::safePath($e->getFile()) . ':' . $e->getLine();

        foreach ($context as $k => $v) {
            if (self::isSafeContextKey((string) $k)) {
                $payload[$k] = is_string($v) ? self::truncate($v) : $v;
            }
        }

        error_log(json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{"error":"log_encode_failed"}');
    }

    /**
     * @return array<string, mixed>
     */
    private static function basePayload(string $level): array
    {
        $path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
        if (!is_string($path) || $path === '') {
            $path = '/';
        }

        return [
            'time' => gmdate('c'),
            'level' => $level,
            'request_id' => RequestContext::id(),
            'method' => strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET')),
            'path' => $path,
        ];
    }

    private static function truncate(string $message): string
    {
        if (mb_strlen($message, 'UTF-8') <= self::MESSAGE_MAX) {
            return $message;
        }

        return mb_substr($message, 0, self::MESSAGE_MAX, 'UTF-8');
    }

    private static function safePath(string $file): string
    {
        // Tam sistem yolu yerine dosya adı yeterli
        return basename($file);
    }

    private static function isSafeContextKey(string $key): bool
    {
        $blocked = [
            'token', 'password', 'pass', 'secret', 'authorization',
            'cookie', 'cookies', 'body', 'ip', 'remote_addr', 'raw_ip',
            'edit_token', 'admin_token', 'authorization_header',
        ];
        $lower = strtolower($key);

        return !in_array($lower, $blocked, true)
            && !str_contains($lower, 'token')
            && !str_contains($lower, 'password')
            && !str_contains($lower, 'cookie');
    }
}
