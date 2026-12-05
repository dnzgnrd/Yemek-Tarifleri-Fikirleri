<?php

declare(strict_types=1);

namespace App;

final class Cors
{
    /** OPTIONS dahil tam CORS (erken çıkış dahil). */
    public static function apply(): void
    {
        self::applyHeadersOnly();

        if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
            http_response_code(204);
            exit;
        }
    }

    /** Hata yanıtlarında da aynı CORS başlıkları (exit yok). */
    public static function applyHeadersOnly(): void
    {
        $origin = Config::get('CORS_ORIGIN', 'http://localhost:5173') ?? 'http://localhost:5173';
        $requestOrigin = $_SERVER['HTTP_ORIGIN'] ?? '';

        if ($requestOrigin === $origin) {
            header('Access-Control-Allow-Origin: ' . $origin);
            header('Vary: Origin');
            header('Access-Control-Allow-Credentials: true');
        }

        header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Edit-Token, X-Admin-Token, X-CSRF-Token, X-Request-Id');
        header('Access-Control-Expose-Headers: X-Request-Id, Retry-After');
        header('Access-Control-Max-Age: 86400');
    }
}
