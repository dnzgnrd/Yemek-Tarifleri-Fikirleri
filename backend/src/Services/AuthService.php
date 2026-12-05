<?php

declare(strict_types=1);

namespace App\Services;

use App\Repositories\UserRepository;
use App\Support\ClientHash;
use App\Support\Input;
use App\Support\PasswordHasher;
use App\Support\Text;

final class AuthService
{
    private const USERNAME_MIN = 3;
    private const USERNAME_MAX = 32;
    private const PASSWORD_MIN = 8;
    private const PASSWORD_MAX = 128;

    private const REGISTER_MAX = 10;
    private const REGISTER_WINDOW = 86400; // 10 / gün / IP

    private const LOGIN_FAIL_MAX = 10;
    private const LOGIN_FAIL_WINDOW = 3600; // 10 / saat

    /** @var list<string> */
    private const RESERVED = [
        'admin', 'administrator', 'api', 'root', 'system', 'support',
        'mod', 'moderator', 'tarifler', 'null', 'undefined',
    ];

    public function __construct(
        private readonly UserRepository $users = new UserRepository(),
        private readonly AuthSession $session = new AuthSession(),
        private readonly RateLimiter $rateLimiter = new RateLimiter(),
    ) {
    }

    /**
     * @param array<string, mixed> $input
     * @return array{user: array{id:int,username:string,email:?string}, csrf_token: string}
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
        $emailRaw = Input::bodyString($input, 'email', '');
        $password = Input::bodyString($input, 'password', '');

        $errors = $this->validateUsername($usernameRaw);
        $errors = array_merge($errors, $this->validateEmailField($emailRaw, required: true));
        $errors = array_merge($errors, $this->validatePassword($password));
        if ($errors !== []) {
            throw new ValidationException($errors);
        }

        $username = strtolower(Text::clean($usernameRaw));
        $email = $this->normalizeEmail($emailRaw);
        if ($email === null) {
            throw new ValidationException(['email' => 'Geçerli bir e-posta gir.']);
        }

        if ($this->users->existsUsername($username)) {
            throw new ValidationException([
                'username' => 'Bu kullanıcı adı alınmış.',
            ]);
        }
        if ($this->users->existsEmail($email)) {
            throw new ValidationException([
                'email' => 'Bu e-posta zaten kayıtlı.',
            ]);
        }

        try {
            $hash = PasswordHasher::hash($password);
        } catch (\InvalidArgumentException) {
            throw new ValidationException([
                'password' => 'Şifre en az 8 karakter olmalı (bcrypt için en fazla 72 bayt).',
            ]);
        }

        try {
            $id = $this->users->insert($username, $hash, $email);
        } catch (\PDOException $e) {
            if ((int) ($e->errorInfo[1] ?? 0) === 1062) {
                $msg = (string) ($e->errorInfo[2] ?? '');
                if (stripos($msg, 'email') !== false) {
                    throw new ValidationException([
                        'email' => 'Bu e-posta zaten kayıtlı.',
                    ]);
                }
                throw new ValidationException([
                    'username' => 'Bu kullanıcı adı alınmış.',
                ]);
            }
            throw $e;
        }

        return $this->session->createForUser($id, $username, $email);
    }

    /**
     * @param array<string, mixed> $input
     * @return array{user: array{id:int,username:string,email:?string}, csrf_token: string}
     */
    public function login(array $input): array
    {
        $honeypot = Text::clean(Input::bodyString($input, 'website', ''));
        if ($honeypot !== '') {
            throw new HoneypotException();
        }

        $ipHash = ClientHash::fromRequest();
        $usernameRaw = Input::bodyString($input, 'username', '');
        $password = Input::bodyString($input, 'password', '');
        $username = strtolower(Text::clean($usernameRaw));
        $userKey = hash('sha256', 'login_user:' . $username);

        $this->assertLoginFailAllowed($ipHash, $userKey);

        $user = $username !== '' ? $this->users->findByUsername($username) : null;

        if ($user === null || (int) ($user['is_disabled'] ?? 0) === 1) {
            PasswordHasher::dummyVerify($password !== '' ? $password : 'x');
            $this->recordLoginFail($ipHash, $userKey);
            throw new ValidationException([
                '_form' => 'Kullanıcı adı veya şifre hatalı.',
            ]);
        }

        $ok = $password !== '' && PasswordHasher::verify($password, (string) $user['password_hash']);
        if (!$ok) {
            $this->recordLoginFail($ipHash, $userKey);
            throw new ValidationException([
                '_form' => 'Kullanıcı adı veya şifre hatalı.',
            ]);
        }

        $email = isset($user['email']) && is_string($user['email']) && $user['email'] !== ''
            ? (string) $user['email']
            : null;

        return $this->session->createForUser((int) $user['id'], (string) $user['username'], $email);
    }

    public function logout(): void
    {
        $this->session->destroy();
    }

    /**
     * @return array{user: array{id:int,username:string,email:?string}|null, csrf_token: string|null}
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
     * Girişliyken e-posta ekle / güncelle (şifre onayı gerekir).
     *
     * @param array<string, mixed> $input
     * @return array{user: array{id:int,username:string,email:?string}, csrf_token: string}
     */
    public function updateEmail(array $input): array
    {
        $this->session->requireCsrfAndOrigin();
        $current = $this->session->requireUser();

        $password = Input::bodyString($input, 'password', '');
        $emailRaw = Input::bodyString($input, 'email', '');

        $errors = $this->validateEmailField($emailRaw, required: true);
        if ($password === '') {
            $errors['password'] = 'Şifreni gir.';
        }
        if ($errors !== []) {
            throw new ValidationException($errors);
        }

        $email = $this->normalizeEmail($emailRaw);
        if ($email === null) {
            throw new ValidationException(['email' => 'Geçerli bir e-posta gir.']);
        }

        $row = $this->users->findAuthById((int) $current['id']);
        if ($row === null) {
            throw new UnauthorizedException();
        }

        if (!PasswordHasher::verify($password, (string) $row['password_hash'])) {
            throw new ValidationException(['password' => 'Şifre hatalı.']);
        }

        $existingEmail = isset($row['email']) && is_string($row['email']) ? (string) $row['email'] : null;
        if ($existingEmail !== null && strcasecmp($existingEmail, $email) === 0) {
            $csrf = $this->session->csrfToken();
            if ($csrf === null) {
                throw new UnauthorizedException();
            }

            return [
                'user' => [
                    'id' => (int) $row['id'],
                    'username' => (string) $row['username'],
                    'email' => $existingEmail,
                ],
                'csrf_token' => $csrf,
            ];
        }

        if ($this->users->existsEmail($email)) {
            throw new ValidationException(['email' => 'Bu e-posta zaten kayıtlı.']);
        }

        try {
            $this->users->updateEmail((int) $row['id'], $email);
        } catch (\PDOException $e) {
            if ((int) ($e->errorInfo[1] ?? 0) === 1062) {
                throw new ValidationException(['email' => 'Bu e-posta zaten kayıtlı.']);
            }
            throw $e;
        }

        // Oturum önbelleğini / CSRF’yi yenile
        return $this->session->createForUser(
            (int) $row['id'],
            (string) $row['username'],
            $email,
        );
    }

    /**
     * Hesap silme fail limiti (Aşama 3 kullanacak); Aşama 1'de hazır.
     */
    public function assertDeleteAccountFailAllowed(string $username): void
    {
        $ipHash = ClientHash::fromRequest();
        $userKey = hash('sha256', 'delete_user:' . strtolower($username));
        $this->assertLoginFailAllowed($ipHash, $userKey, 'auth_delete_fail');
    }

    public function recordDeleteAccountFail(string $username): void
    {
        $ipHash = ClientHash::fromRequest();
        $userKey = hash('sha256', 'delete_user:' . strtolower($username));
        $this->recordLoginFail($ipHash, $userKey, 'auth_delete_fail');
    }

    /**
     * @return array<string, string>
     */
    public function validatePasswordPublic(string $password): array
    {
        return $this->validatePassword($password);
    }

    public function normalizeEmail(string $raw): ?string
    {
        $email = strtolower(trim(Text::clean($raw)));
        if ($email === '' || strlen($email) > 254) {
            return null;
        }
        if (filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            return null;
        }

        return $email;
    }

    private function assertLoginFailAllowed(
        string $ipHash,
        string $userKey,
        string $prefix = 'auth_login_fail',
    ): void {
        foreach ([$ipHash => $prefix . '_ip', $userKey => $prefix . '_user'] as $hash => $action) {
            $st = $this->rateLimiter->status(
                $action,
                $hash,
                self::LOGIN_FAIL_MAX,
                self::LOGIN_FAIL_WINDOW,
            );
            if (!$st['allowed']) {
                throw new RateLimitException(
                    $st['retryAfter'],
                    'Çok fazla deneme. Lütfen bir süre sonra tekrar dene.',
                );
            }
        }
    }

    private function recordLoginFail(
        string $ipHash,
        string $userKey,
        string $prefix = 'auth_login_fail',
    ): void {
        foreach ([$ipHash => $prefix . '_ip', $userKey => $prefix . '_user'] as $hash => $action) {
            $this->rateLimiter->consume(
                $action,
                $hash,
                self::LOGIN_FAIL_MAX,
                self::LOGIN_FAIL_WINDOW,
                'Çok fazla deneme. Lütfen bir süre sonra tekrar dene.',
            );
        }
    }

    /**
     * @return array<string, string>
     */
    private function validateUsername(string $raw): array
    {
        $username = strtolower(Text::clean($raw));
        $len = strlen($username);
        if ($len < self::USERNAME_MIN || $len > self::USERNAME_MAX) {
            return ['username' => 'Kullanıcı adı 3–32 karakter olmalı.'];
        }
        if (preg_match('/[^a-z0-9._]/', $username) === 1) {
            return ['username' => 'Yalnızca a-z, 0-9, alt çizgi ve nokta kullan.'];
        }
        if ($username[0] === '.' || $username[0] === '_') {
            return ['username' => 'Kullanıcı adı harf veya rakamla başlamalı.'];
        }
        if (str_ends_with($username, '.')) {
            return ['username' => 'Kullanıcı adı nokta ile bitemez.'];
        }
        if (str_contains($username, '..') || str_contains($username, '__')) {
            return ['username' => 'Ardışık nokta veya alt çizgi kullanılamaz.'];
        }
        if (in_array($username, self::RESERVED, true)) {
            return ['username' => 'Bu kullanıcı adı kullanılamaz.'];
        }

        return [];
    }

    /**
     * @return array<string, string>
     */
    private function validateEmailField(string $raw, bool $required): array
    {
        $trimmed = trim(Text::clean($raw));
        if ($trimmed === '') {
            return $required ? ['email' => 'E-posta gerekli.'] : [];
        }
        if ($this->normalizeEmail($trimmed) === null) {
            return ['email' => 'Geçerli bir e-posta gir.'];
        }

        return [];
    }

    /**
     * @return array<string, string>
     */
    private function validatePassword(string $password): array
    {
        $len = strlen($password);
        if ($len < self::PASSWORD_MIN) {
            return ['password' => 'Şifre en az 8 karakter olmalı.'];
        }
        if ($len > self::PASSWORD_MAX) {
            return ['password' => 'Şifre en fazla 128 karakter olmalı.'];
        }
        if (!defined('PASSWORD_ARGON2ID') && $len > PasswordHasher::BCRYPT_MAX_BYTES) {
            return ['password' => 'Şifre en fazla 72 bayt olabilir.'];
        }

        return [];
    }
}
