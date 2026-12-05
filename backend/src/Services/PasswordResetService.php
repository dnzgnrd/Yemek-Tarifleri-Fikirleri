<?php

declare(strict_types=1);

namespace App\Services;

use App\Config;
use App\Repositories\PasswordResetTokenRepository;
use App\Repositories\SessionRepository;
use App\Repositories\UserRepository;
use App\Support\ClientHash;
use App\Support\Input;
use App\Support\PasswordHasher;
use App\Support\Text;

final class PasswordResetService
{
    private const TOKEN_TTL_SECONDS = 3600; // 1 saat
    private const REQUEST_MAX = 5;
    private const REQUEST_WINDOW = 3600; // 5 / saat / IP
    private const RESET_FAIL_MAX = 10;
    private const RESET_FAIL_WINDOW = 3600;

    /** Kullanıcıya her zaman aynı mesaj (e-posta var/yok sızdırma). */
    public const GENERIC_REQUEST_MESSAGE =
        'Eğer bu e-posta ile kayıtlı bir hesap varsa, sıfırlama bağlantısı gönderildi. Gelen kutunu ve spam klasörünü kontrol et.';

    public function __construct(
        private readonly UserRepository $users = new UserRepository(),
        private readonly PasswordResetTokenRepository $tokens = new PasswordResetTokenRepository(),
        private readonly SessionRepository $sessions = new SessionRepository(),
        private readonly RateLimiter $rateLimiter = new RateLimiter(),
        private readonly Mailer $mailer = new Mailer(),
        private readonly AuthService $auth = new AuthService(),
        private readonly AuthSession $session = new AuthSession(),
    ) {
    }

    /**
     * @param array<string, mixed> $input
     * @return array{message: string}
     */
    public function request(array $input): array
    {
        $honeypot = Text::clean(Input::bodyString($input, 'website', ''));
        if ($honeypot !== '') {
            throw new HoneypotException();
        }

        $this->rateLimiter->consume(
            'auth_password_reset_request',
            ClientHash::fromRequest(),
            self::REQUEST_MAX,
            self::REQUEST_WINDOW,
            'Çok fazla istek. Lütfen bir süre sonra tekrar dene.',
        );

        $emailRaw = Input::bodyString($input, 'email', '');
        $email = $this->auth->normalizeEmail($emailRaw);

        if ($email === null) {
            return ['message' => self::GENERIC_REQUEST_MESSAGE];
        }

        $user = $this->users->findByEmail($email);
        if ($user === null || (int) ($user['is_disabled'] ?? 0) === 1) {
            return ['message' => self::GENERIC_REQUEST_MESSAGE];
        }

        $plain = bin2hex(random_bytes(32));
        $hash = hash('sha256', $plain);
        $now = gmdate('Y-m-d H:i:s');
        $expires = gmdate('Y-m-d H:i:s', time() + self::TOKEN_TTL_SECONDS);

        $this->tokens->deleteAllForUser((int) $user['id']);
        $this->tokens->insert($hash, (int) $user['id'], $expires, $now);

        $base = rtrim(Config::get('APP_PUBLIC_URL', 'http://localhost:5173') ?? 'http://localhost:5173', '/');
        $link = $base . '/sifre-sifirla?token=' . urlencode($plain);

        $body = "Merhaba,\n\n"
            . "Tarifler hesabın için şifre sıfırlama istendi.\n"
            . "Bağlantı 1 saat geçerlidir:\n\n"
            . $link . "\n\n"
            . "Bu isteği sen yapmadıysan bu e-postayı yok sayabilirsin.\n";

        $this->mailer->send($email, 'Şifre sıfırlama — Tarifler', $body);

        return ['message' => self::GENERIC_REQUEST_MESSAGE];
    }

    /**
     * @param array<string, mixed> $input
     * @return array{user: array{id:int,username:string,email:?string}, csrf_token: string}
     */
    public function reset(array $input): array
    {
        $honeypot = Text::clean(Input::bodyString($input, 'website', ''));
        if ($honeypot !== '') {
            throw new HoneypotException();
        }

        $ipHash = ClientHash::fromRequest();
        $st = $this->rateLimiter->status(
            'auth_password_reset_fail',
            $ipHash,
            self::RESET_FAIL_MAX,
            self::RESET_FAIL_WINDOW,
        );
        if (!$st['allowed']) {
            throw new RateLimitException(
                $st['retryAfter'],
                'Çok fazla deneme. Lütfen bir süre sonra tekrar dene.',
            );
        }

        $token = Input::bodyString($input, 'token', '');
        $password = Input::bodyString($input, 'password', '');

        $errors = $this->auth->validatePasswordPublic($password);
        if ($token === '' || strlen($token) < 32) {
            $errors['token'] = 'Geçersiz veya süresi dolmuş bağlantı.';
        }
        if ($errors !== []) {
            $this->rateLimiter->consume(
                'auth_password_reset_fail',
                $ipHash,
                self::RESET_FAIL_MAX,
                self::RESET_FAIL_WINDOW,
                'Çok fazla deneme. Lütfen bir süre sonra tekrar dene.',
            );
            throw new ValidationException($errors);
        }

        $hash = hash('sha256', $token);
        $row = $this->tokens->findByHash($hash);
        if ($row === null) {
            $this->rateLimiter->consume(
                'auth_password_reset_fail',
                $ipHash,
                self::RESET_FAIL_MAX,
                self::RESET_FAIL_WINDOW,
                'Çok fazla deneme. Lütfen bir süre sonra tekrar dene.',
            );
            throw new ValidationException([
                'token' => 'Geçersiz veya süresi dolmuş bağlantı.',
            ]);
        }

        $expires = strtotime($row['expires_at'] . ' UTC');
        if ($expires === false || $expires < time()) {
            $this->tokens->deleteByHash($hash);
            $this->rateLimiter->consume(
                'auth_password_reset_fail',
                $ipHash,
                self::RESET_FAIL_MAX,
                self::RESET_FAIL_WINDOW,
                'Çok fazla deneme. Lütfen bir süre sonra tekrar dene.',
            );
            throw new ValidationException([
                'token' => 'Geçersiz veya süresi dolmuş bağlantı.',
            ]);
        }

        $user = $this->users->findAuthById((int) $row['user_id']);
        if ($user === null || (int) ($user['is_disabled'] ?? 0) === 1) {
            $this->tokens->deleteByHash($hash);
            $this->rateLimiter->consume(
                'auth_password_reset_fail',
                $ipHash,
                self::RESET_FAIL_MAX,
                self::RESET_FAIL_WINDOW,
                'Çok fazla deneme. Lütfen bir süre sonra tekrar dene.',
            );
            throw new ValidationException([
                'token' => 'Geçersiz veya süresi dolmuş bağlantı.',
            ]);
        }

        try {
            $passwordHash = PasswordHasher::hash($password);
        } catch (\InvalidArgumentException) {
            throw new ValidationException([
                'password' => 'Şifre en az 8 karakter olmalı (bcrypt için en fazla 72 bayt).',
            ]);
        }

        $this->users->updatePasswordHash((int) $user['id'], $passwordHash);
        $this->tokens->deleteAllForUser((int) $user['id']);
        $this->sessions->deleteAllForUser((int) $user['id']);

        $email = isset($user['email']) && is_string($user['email']) && $user['email'] !== ''
            ? (string) $user['email']
            : null;

        return $this->session->createForUser(
            (int) $user['id'],
            (string) $user['username'],
            $email,
        );
    }
}
