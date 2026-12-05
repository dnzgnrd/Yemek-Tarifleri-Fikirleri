<?php

declare(strict_types=1);

namespace App\Services;

use App\Repositories\UserRepository;
use App\Support\ClientHash;
use App\Support\Input;
use App\Support\Text;

final class AuthService
{
    private const USERNAME_MIN = 3;
    private const USERNAME_MAX = 32;
    private const PASSWORD_MIN = 8;
    private const PASSWORD_MAX = 128;

    private const REGISTER_MAX = 5;
    private const REGISTER_WINDOW = 3600;
    private const LOGIN_FAIL_MAX = 10;
    private const LOGIN_FAIL_WINDOW = 900;

    /** @var list<string> */
    private const RESERVED = [
        'admin', 'administrator', 'api', 'root', 'system', 'tarifler', 'support', 'mod', 'moderator',
    ];

    public function __construct(
        private readonly UserRepository $users = new UserRepository(),
        private readonly AuthSession $session = new AuthSession(),
        private readonly RateLimiter $rateLimiter = new RateLimiter(),
    ) {
    }

    /**
     * @param array<string, mixed> $input
     * @return array{user: array{id:int,username:string}, csrf_token: string}
     */
    public function register(array $input): array
    {
        $honeypot = Text::clean(Input::bodyString($input, 'website', ''));
        if ($honeypot !== '') {
            throw new HoneypotException();
        }

        $this->rateLimiter->consume(
            'auth_register',
            ClientHash::fromRequest(),
            self::REGISTER_MAX,
            self::REGISTER_WINDOW,
            'Çok fazla kayıt denemesi. Lütfen bir süre sonra tekrar dene.',
        );

        $usernameRaw = Input::bodyString($input, 'username', '');
        $password = Input::bodyString($input, 'password', '');

        $errors = $this->validateUsername($usernameRaw);
        $errors = array_merge($errors, $this->validatePassword($password));
        if ($errors !== []) {
            throw new ValidationException($errors);
        }

        $username = Text::clean($usernameRaw);
        $fold = Text::turkishFold($username);

        if ($this->users->existsFold($fold)) {
            // Enumeration azaltma: genel mesaj (alan bazlı değil)
            throw new ValidationException([
                '_form' => 'Kayıt tamamlanamadı. Bilgileri kontrol edip tekrar dene.',
            ]);
        }

        $hash = password_hash($password, PASSWORD_DEFAULT);
        if ($hash === false) {
            throw new \RuntimeException('password_hash failed');
        }

        try {
            $id = $this->users->insert($username, $fold, $hash);
        } catch (\PDOException $e) {
            // Unique yarışı
            if ((int) ($e->errorInfo[1] ?? 0) === 1062) {
                throw new ValidationException([
                    '_form' => 'Kayıt tamamlanamadı. Bilgileri kontrol edip tekrar dene.',
                ]);
            }
            throw $e;
        }

        return $this->session->createForUser($id, $username);
    }

    /**
     * @param array<string, mixed> $input
     * @return array{user: array{id:int,username:string}, csrf_token: string}
     */
    public function login(array $input): array
    {
        $honeypot = Text::clean(Input::bodyString($input, 'website', ''));
        if ($honeypot !== '') {
            throw new HoneypotException();
        }

        $clientHash = ClientHash::fromRequest();
        $limit = $this->rateLimiter->status(
            'auth_login_fail',
            $clientHash,
            self::LOGIN_FAIL_MAX,
            self::LOGIN_FAIL_WINDOW,
        );
        if (!$limit['allowed']) {
            throw new RateLimitException(
                $limit['retryAfter'],
                'Çok fazla giriş denemesi. Lütfen bir süre sonra tekrar dene.',
            );
        }

        $usernameRaw = Input::bodyString($input, 'username', '');
        $password = Input::bodyString($input, 'password', '');
        $fold = Text::turkishFold(Text::clean($usernameRaw));

        $user = $fold !== '' ? $this->users->findByFold($fold) : null;
        $ok = $user !== null
            && (int) ($user['is_disabled'] ?? 0) === 0
            && is_string($password)
            && $password !== ''
            && password_verify($password, (string) $user['password_hash']);

        if (!$ok) {
            $this->rateLimiter->consume(
                'auth_login_fail',
                $clientHash,
                self::LOGIN_FAIL_MAX,
                self::LOGIN_FAIL_WINDOW,
                'Çok fazla giriş denemesi. Lütfen bir süre sonra tekrar dene.',
            );
            throw new ValidationException([
                '_form' => 'Kullanıcı adı veya şifre hatalı.',
            ]);
        }

        return $this->session->createForUser((int) $user['id'], (string) $user['username']);
    }

    public function logout(): void
    {
        $this->session->destroy();
    }

    /**
     * @return array{user: array{id:int,username:string}|null, csrf_token: string|null}
     */
    public function me(): array
    {
        $user = $this->session->user();

        return [
            'user' => $user,
            'csrf_token' => $user !== null ? $this->session->csrfToken() : null,
        ];
    }

    /**
     * @return array<string, string>
     */
    private function validateUsername(string $raw): array
    {
        $username = Text::clean($raw);
        $len = mb_strlen($username, 'UTF-8');
        if ($len < self::USERNAME_MIN || $len > self::USERNAME_MAX) {
            return ['username' => 'Kullanıcı adı 3–32 karakter olmalı.'];
        }

        // Harf (Unicode), rakam, alt çizgi; boşluk yok
        if (preg_match('/^[\p{L}\p{N}_]+$/u', $username) !== 1) {
            return ['username' => 'Kullanıcı adı yalnızca harf, rakam ve alt çizgi içerebilir.'];
        }

        $fold = Text::turkishFold($username);
        if (in_array($fold, self::RESERVED, true)) {
            return ['username' => 'Bu kullanıcı adı kullanılamaz.'];
        }

        return [];
    }

    /**
     * @return array<string, string>
     */
    private function validatePassword(string $password): array
    {
        $len = strlen($password);
        if ($len < self::PASSWORD_MIN || $len > self::PASSWORD_MAX) {
            return ['password' => 'Şifre en az 8, en fazla 128 karakter olmalı.'];
        }

        return [];
    }
}
