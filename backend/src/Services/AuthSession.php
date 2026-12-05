<?php

declare(strict_types=1);

namespace App\Services;

use App\Config;
use App\Repositories\SessionRepository;
use App\Repositories\UserRepository;

/**
 * HttpOnly oturum çerezi + CSRF (JSON alanı / X-CSRF-Token).
 */
final class AuthSession
{
    public const COOKIE = 'tarifler_sid';
    public const CSRF_HEADER = 'HTTP_X_CSRF_TOKEN';
    private const LIFETIME_SECONDS = 1_209_600; // 14 gün

    private static ?array $user = null;
    private static ?string $sessionId = null;
    private static ?string $csrfToken = null;
    private static bool $booted = false;

    public function __construct(
        private readonly SessionRepository $sessions = new SessionRepository(),
        private readonly UserRepository $users = new UserRepository(),
    ) {
    }

    /** İstek başında bir kez: çerezden oturum yükle. */
    public function boot(): void
    {
        if (self::$booted) {
            return;
        }
        self::$booted = true;

        $sid = self::readCookie();
        if ($sid === null) {
            return;
        }

        $row = $this->sessions->findValid($sid);
        if ($row === null) {
            self::clearCookie();
            return;
        }

        $user = $this->users->findById((int) $row['user_id']);
        if ($user === null || (int) ($user['is_disabled'] ?? 0) === 1) {
            $this->sessions->delete($sid);
            self::clearCookie();
            return;
        }

        self::$sessionId = $sid;
        self::$csrfToken = (string) $row['csrf_token'];
        self::$user = [
            'id' => (int) $user['id'],
            'username' => (string) $user['username'],
        ];

        // Sliding expiry (günde bir kez yeterli; her istekte UPDATE maliyeti düşük tutulabilir)
        $this->sessions->touchExpiry($sid, self::expiryUtc());
    }

    public function userId(): ?int
    {
        $this->boot();

        return self::$user['id'] ?? null;
    }

    /**
     * @return array{id:int,username:string}|null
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

    /** Mutating isteklerde CSRF zorunlu (oturum varken). */
    public function requireCsrf(): void
    {
        $this->boot();
        if (self::$sessionId === null || self::$csrfToken === null) {
            throw new UnauthorizedException();
        }

        $sent = self::readCsrfHeader();
        if ($sent === '' || !hash_equals(self::$csrfToken, $sent)) {
            throw new ForbiddenException();
        }
    }

    /**
     * Yeni oturum açar (login/register). Eski çerez varsa silinir (fixation koruması).
     *
     * @return array{user: array{id:int,username:string}, csrf_token: string}
     */
    public function createForUser(int $userId, string $username): array
    {
        $old = self::readCookie();
        if ($old !== null) {
            $this->sessions->delete($old);
        }

        $sid = bin2hex(random_bytes(32));
        $csrf = bin2hex(random_bytes(32));
        $this->sessions->create($sid, $userId, $csrf, self::expiryUtc());
        self::setCookie($sid);

        self::$booted = true;
        self::$sessionId = $sid;
        self::$csrfToken = $csrf;
        self::$user = ['id' => $userId, 'username' => $username];

        return [
            'user' => self::$user,
            'csrf_token' => $csrf,
        ];
    }

    public function destroy(): void
    {
        $this->boot();
        if (self::$sessionId !== null) {
            $this->sessions->delete(self::$sessionId);
        }
        self::clearCookie();
        self::$user = null;
        self::$sessionId = null;
        self::$csrfToken = null;
        self::$booted = true;
    }

    private static function expiryUtc(): string
    {
        return gmdate('Y-m-d H:i:s', time() + self::LIFETIME_SECONDS);
    }

    private static function readCookie(): ?string
    {
        $raw = $_COOKIE[self::COOKIE] ?? null;
        if (!is_string($raw) || $raw === '' || preg_match('/^[a-f0-9]{64}$/', $raw) !== 1) {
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
        $secure = self::cookieSecure();
        setcookie(self::COOKIE, $sessionId, [
            'expires' => time() + self::LIFETIME_SECONDS,
            'path' => '/',
            'secure' => $secure,
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
        $_COOKIE[self::COOKIE] = $sessionId;
    }

    private static function clearCookie(): void
    {
        $secure = self::cookieSecure();
        setcookie(self::COOKIE, '', [
            'expires' => time() - 3600,
            'path' => '/',
            'secure' => $secure,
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
