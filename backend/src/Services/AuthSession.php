<?php

declare(strict_types=1);

namespace App\Services;

use App\Config;
use App\Repositories\SessionRepository;
use App\Repositories\UserRepository;

/**
 * HttpOnly oturum: çerezde ham id, DB'de SHA-256 hash.
 * Mutlak süre + boşta (idle) süre; CSRF + Origin (mutating).
 */
final class AuthSession
{
    public const COOKIE = 'tarifler_sid';
    public const CSRF_HEADER = 'HTTP_X_CSRF_TOKEN';

    private const ABSOLUTE_SECONDS = 1_209_600; // 14 gün
    private const IDLE_SECONDS = 604_800; // 7 gün

    private static ?array $user = null;
    /** Ham çerez değeri (hash değil) */
    private static ?string $rawSessionId = null;
    private static ?string $idHash = null;
    private static ?string $csrfToken = null;
    private static bool $booted = false;

    public function __construct(
        private readonly SessionRepository $sessions = new SessionRepository(),
        private readonly UserRepository $users = new UserRepository(),
    ) {
    }

    public function boot(): void
    {
        if (self::$booted) {
            return;
        }
        self::$booted = true;

        $raw = self::readCookie();
        if ($raw === null) {
            return;
        }

        $hash = self::hashId($raw);
        $row = $this->sessions->findByHash($hash);
        if ($row === null) {
            self::clearCookie();
            return;
        }

        $now = time();
        $created = strtotime($row['created_at'] . ' UTC') ?: 0;
        $lastSeen = strtotime($row['last_seen_at'] . ' UTC') ?: 0;
        $expires = strtotime($row['expires_at'] . ' UTC') ?: 0;

        if ($now >= $expires || ($now - $created) > self::ABSOLUTE_SECONDS) {
            $this->sessions->deleteByHash($hash);
            self::clearCookie();
            return;
        }
        if (($now - $lastSeen) > self::IDLE_SECONDS) {
            $this->sessions->deleteByHash($hash);
            self::clearCookie();
            return;
        }

        $user = $this->users->findById((int) $row['user_id']);
        if ($user === null || (int) ($user['is_disabled'] ?? 0) === 1) {
            $this->sessions->deleteAllForUser((int) $row['user_id']);
            self::clearCookie();
            return;
        }

        self::$rawSessionId = $raw;
        self::$idHash = $hash;
        self::$csrfToken = (string) $row['csrf_token'];
        self::$user = self::userPayload($user);

        $this->sessions->touch($hash, gmdate('Y-m-d H:i:s'));
    }

    public function userId(): ?int
    {
        $this->boot();

        return self::$user['id'] ?? null;
    }

    /**
     * @return array{id:int,username:string,email:?string}|null
     */
    public function user(): ?array
    {
        $this->boot();

        return self::$user;
    }

    public function csrfToken(): ?string
    {
        $this->boot();

        return self::$csrfToken;
    }

    public function requireUser(): array
    {
        $user = $this->user();
        if ($user === null) {
            throw new UnauthorizedException();
        }

        return $user;
    }

    /** Mutating: CSRF + Origin (CORS_ORIGIN ile eşleşmeli). */
    public function requireCsrfAndOrigin(): void
    {
        $this->boot();
        if (self::$idHash === null || self::$csrfToken === null) {
            throw new UnauthorizedException();
        }

        if (!self::originAllowed()) {
            throw new ForbiddenException();
        }

        $sent = self::readCsrfHeader();
        if ($sent === '' || !hash_equals(self::$csrfToken, $sent)) {
            throw new ForbiddenException();
        }
    }

    /** Geriye uyum: requireCsrf → CSRF+Origin */
    public function requireCsrf(): void
    {
        $this->requireCsrfAndOrigin();
    }

    /**
     * @return array{user: array{id:int,username:string,email:?string}, csrf_token: string}
     */
    public function createForUser(int $userId, string $username, ?string $email = null): array
    {
        if (self::$idHash !== null) {
            $this->sessions->deleteByHash(self::$idHash);
        } else {
            $old = self::readCookie();
            if ($old !== null) {
                $this->sessions->deleteByHash(self::hashId($old));
            }
        }

        $raw = bin2hex(random_bytes(32));
        $hash = self::hashId($raw);
        $csrf = bin2hex(random_bytes(32));
        $now = gmdate('Y-m-d H:i:s');
        $exp = gmdate('Y-m-d H:i:s', time() + self::ABSOLUTE_SECONDS);

        $this->sessions->create($hash, $userId, $csrf, $now, $now, $exp);
        self::setCookie($raw);

        // email verilmediyse DB'den oku (reset / eski çağrılar)
        if ($email === null) {
            $row = $this->users->findById($userId);
            $email = isset($row['email']) && is_string($row['email']) && $row['email'] !== ''
                ? (string) $row['email']
                : null;
        }

        self::$booted = true;
        self::$rawSessionId = $raw;
        self::$idHash = $hash;
        self::$csrfToken = $csrf;
        self::$user = [
            'id' => $userId,
            'username' => $username,
            'email' => $email,
        ];

        return [
            'user' => self::$user,
            'csrf_token' => $csrf,
        ];
    }

    /**
     * @param array{id:int|string,username:string,email?:?string} $row
     * @return array{id:int,username:string,email:?string}
     */
    private static function userPayload(array $row): array
    {
        $email = $row['email'] ?? null;
        if (!is_string($email) || $email === '') {
            $email = null;
        }

        return [
            'id' => (int) $row['id'],
            'username' => (string) $row['username'],
            'email' => $email,
        ];
    }

    public function destroy(): void
    {
        $this->boot();
        if (self::$idHash !== null) {
            $this->sessions->deleteByHash(self::$idHash);
        }
        self::clearCookie();
        self::$user = null;
        self::$rawSessionId = null;
        self::$idHash = null;
        self::$csrfToken = null;
        self::$booted = true;
    }

    public function destroyAllForCurrentUser(): void
    {
        $this->boot();
        $uid = self::$user['id'] ?? null;
        if ($uid !== null) {
            $this->sessions->deleteAllForUser($uid);
        }
        self::clearCookie();
        self::$user = null;
        self::$rawSessionId = null;
        self::$idHash = null;
        self::$csrfToken = null;
        self::$booted = true;
    }

    public static function hashId(string $rawSessionId): string
    {
        return hash('sha256', $rawSessionId);
    }

    public static function originAllowed(): bool
    {
        $expected = Config::get('CORS_ORIGIN', 'http://localhost:5173') ?? 'http://localhost:5173';
        $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
        if (is_string($origin) && $origin !== '') {
            return hash_equals($expected, $origin);
        }

        // Same-origin (proxy / aynı host) Origin olmayabilir — Referer host kontrolü
        $referer = $_SERVER['HTTP_REFERER'] ?? '';
        if (!is_string($referer) || $referer === '') {
            // Yerel CLI/test: Origin yoksa reddet (güvenli varsayılan)
            $env = strtolower(trim(Config::get('APP_ENV', 'local') ?? 'local'));
            return $env === 'local' || $env === 'test';
        }

        $parts = parse_url($referer);
        $exp = parse_url($expected);
        if (!is_array($parts) || !is_array($exp)) {
            return false;
        }

        $h1 = strtolower((string) ($parts['host'] ?? ''));
        $h2 = strtolower((string) ($exp['host'] ?? ''));
        $s1 = (string) ($parts['scheme'] ?? 'http');
        $s2 = (string) ($exp['scheme'] ?? 'http');
        $p1 = (int) ($parts['port'] ?? ($s1 === 'https' ? 443 : 80));
        $p2 = (int) ($exp['port'] ?? ($s2 === 'https' ? 443 : 80));

        return $h1 === $h2 && $s1 === $s2 && $p1 === $p2;
    }

    private static function readCookie(): ?string
    {
        $raw = $_COOKIE[self::COOKIE] ?? null;
        if (!is_string($raw) || preg_match('/^[a-f0-9]{64}$/', $raw) !== 1) {
            return null;
        }

        return $raw;
    }

    private static function readCsrfHeader(): string
    {
        $h = $_SERVER[self::CSRF_HEADER] ?? '';

        return is_string($h) ? trim($h) : '';
    }

    private static function setCookie(string $sessionId): void
    {
        setcookie(self::COOKIE, $sessionId, [
            'expires' => time() + self::ABSOLUTE_SECONDS,
            'path' => '/',
            'secure' => self::cookieSecure(),
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
        $_COOKIE[self::COOKIE] = $sessionId;
    }

    private static function clearCookie(): void
    {
        setcookie(self::COOKIE, '', [
            'expires' => time() - 3600,
            'path' => '/',
            'secure' => self::cookieSecure(),
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
        unset($_COOKIE[self::COOKIE]);
    }

    private static function cookieSecure(): bool
    {
        $env = strtolower(trim(Config::get('APP_ENV', 'local') ?? 'local'));
        if ($env === 'production' || $env === 'prod') {
            return true;
        }
        $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
            || ((int) ($_SERVER['SERVER_PORT'] ?? 0) === 443);

        return $https;
    }
}
