<?php

declare(strict_types=1);

namespace App;

final class Response
{
    private static bool $securityHeadersSent = false;

    /** Tüm API cevapları (JSON, 404, OPTIONS sonrası dahil) için güvenlik başlıkları */
    public static function sendSecurityHeaders(): void
    {
        if (self::$securityHeadersSent) {
            return;
        }
        self::$securityHeadersSent = true;

        header_remove('X-Powered-By');

        header('X-Content-Type-Options: nosniff');
        header('X-Frame-Options: DENY');
        header('Referrer-Policy: strict-origin-when-cross-origin');
        header('Permissions-Policy: camera=(), microphone=(), geolocation=()');
        header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'");

        $uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
        if (str_contains($uri, '/api/admin')) {
            header('Cache-Control: no-store');
        }
    }

    private static function isHeadRequest(): bool
    {
        return strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'HEAD';
    }

    private static function sendRequestId(): void
    {
        if (!headers_sent()) {
            header('X-Request-Id: ' . RequestContext::id());
        }
    }

    public static function json(mixed $data, int $status = 200): never
    {
        self::sendSecurityHeaders();
        Cors::applyHeadersOnly();
        self::sendRequestId();
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        if (self::isHeadRequest()) {
            exit;
        }
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    /** Oluşturma cevabı: { data, error: null } */
    public static function created(array $data): never
    {
        self::json(['data' => $data, 'error' => null], 201);
    }

    /**
     * Envelope hata: { data: null, error: string|object }
     *
     * @param string|array<string, string> $error
     */
    public static function fail(string|array $error, int $status = 400, ?int $retryAfter = null): never
    {
        if ($retryAfter !== null && !headers_sent()) {
            header('Retry-After: ' . $retryAfter);
        }
        self::json(['data' => null, 'error' => $error], $status);
    }

    public static function error(string $message, int $status = 400): never
    {
        self::json(['data' => null, 'error' => $message], $status);
    }

    public static function noContent(): never
    {
        self::sendSecurityHeaders();
        Cors::applyHeadersOnly();
        self::sendRequestId();
        http_response_code(204);
        exit;
    }

    public static function serverError(\Throwable $e): never
    {
        Log::error($e);
        $msg = Config::showDetailedErrors()
            ? ('Sunucu hatası: ' . mb_substr($e->getMessage(), 0, 300, 'UTF-8'))
            : 'Sunucu hatası.';
        self::fail($msg, 500);
    }
}
