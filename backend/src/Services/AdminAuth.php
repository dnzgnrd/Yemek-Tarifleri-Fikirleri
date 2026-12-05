<?php

declare(strict_types=1);

namespace App\Services;

use App\Config;
use App\Support\ClientHash;

/**
 * Admin token doğrulama. Token loglanmaz.
 * Authorization: Bearer … veya X-Admin-Token.
 */
final class AdminAuth
{
    private const FAIL_ACTION = 'admin_fail';
    private const FAIL_MAX = 20;
    private const FAIL_WINDOW = 900; // 15 dk

    private const ACTION = 'admin';
    private const ACTION_MAX = 120;
    private const ACTION_WINDOW = 60;

    public function __construct(
        private readonly RateLimiter $rateLimiter = new RateLimiter(),
    ) {
    }

    /** Token var ve doğru mu (fail sayacı yok — sahiplik kontrolünde kullan). */
    public function hasValidToken(): bool
    {
        $token = self::readTokenFromRequest();
        $expected = Config::get('ADMIN_TOKEN', '') ?? '';

        return $expected !== '' && $token !== '' && hash_equals($expected, $token);
    }

    public function require(): void
    {
        $clientHash = ClientHash::fromRequest();

        $failStatus = $this->rateLimiter->status(
            self::FAIL_ACTION,
            $clientHash,
            self::FAIL_MAX,
            self::FAIL_WINDOW,
        );
        if (!$failStatus['allowed']) {
            throw new RateLimitException(
                $failStatus['retryAfter'],
                'Çok fazla deneme. Lütfen bir süre sonra tekrar dene.',
            );
        }

        if (!$this->hasValidToken()) {
            $this->rateLimiter->consume(
                self::FAIL_ACTION,
                $clientHash,
                self::FAIL_MAX,
                self::FAIL_WINDOW,
                'Çok fazla deneme. Lütfen bir süre sonra tekrar dene.',
            );
            throw new ForbiddenException();
        }

        $this->rateLimiter->consume(
            self::ACTION,
            $clientHash,
            self::ACTION_MAX,
            self::ACTION_WINDOW,
            'Çok fazla istek. Lütfen bir süre sonra tekrar dene.',
        );
    }

    public static function readTokenFromRequest(): string
    {
        $header = $_SERVER['HTTP_X_ADMIN_TOKEN'] ?? '';
        if (is_string($header) && $header !== '') {
            return trim($header);
        }

        $auth = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
        if (is_string($auth) && preg_match('/^\s*Bearer\s+(\S+)\s*$/i', $auth, $m) === 1) {
            return trim($m[1]);
        }

        return '';
    }
}
