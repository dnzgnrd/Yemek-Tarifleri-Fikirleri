<?php

declare(strict_types=1);

namespace App\Services;

use App\Database;
use App\Support\ClientHash;
use PDO;

/**
 * Edit token doğrulama. Token asla loglanmaz / cevapta dönmez.
 * Başarısız denemeler action_key=token_fail ile rate limit'e yazılır.
 */
final class EditTokenAuth
{
    private const FAIL_ACTION = 'token_fail';
    private const FAIL_MAX = 10;
    private const FAIL_WINDOW = 900; // 15 dk

    public function __construct(
        private readonly RateLimiter $rateLimiter = new RateLimiter(),
    ) {
    }

    public static function readTokenFromRequest(): string
    {
        $header = $_SERVER['HTTP_X_EDIT_TOKEN'] ?? '';
        if (is_string($header) && $header !== '') {
            return trim($header);
        }

        // verify-token için body (token loglanmaz)
        $contentType = $_SERVER['CONTENT_TYPE'] ?? $_SERVER['HTTP_CONTENT_TYPE'] ?? '';
        if (str_contains(strtolower($contentType), 'application/json')) {
            $raw = file_get_contents('php://input');
            if (is_string($raw) && $raw !== '') {
                try {
                    $decoded = json_decode($raw, true, 512, JSON_THROW_ON_ERROR);
                    if (is_array($decoded) && isset($decoded['edit_token']) && is_string($decoded['edit_token'])) {
                        return trim($decoded['edit_token']);
                    }
                } catch (\JsonException) {
                    // yok say
                }
            }
        }

        if (isset($_POST['edit_token']) && is_string($_POST['edit_token'])) {
            return trim($_POST['edit_token']);
        }

        return '';
    }

    /**
     * Slug ile tarif bulur; yok / gizli / yanlış token → ForbiddenException.
     * Gizli tarifler doğru token ile düzenlenebilir (varlık sızdırılmaz).
     *
     * @return array<string, mixed>
     */
    public function requireRecipe(string $slug, ?string $tokenOverride = null): array
    {
        $clientHash = ClientHash::fromRequest();
        $limit = $this->rateLimiter->status(
            self::FAIL_ACTION,
            $clientHash,
            self::FAIL_MAX,
            self::FAIL_WINDOW
        );
        if (!$limit['allowed']) {
            throw new RateLimitException(
                $limit['retryAfter'],
                'Çok fazla hatalı deneme. Lütfen daha sonra tekrar dene.',
            );
        }

        $token = $tokenOverride ?? self::readTokenFromRequest();
        if ($token === '' || $slug === '') {
            $this->recordFailure($clientHash);
            throw new ForbiddenException();
        }

        $stmt = Database::connection()->prepare(
            'SELECT id, user_id, category_id, title, slug, description,
                    cover_image_path, video_path,
                    prep_time_minutes, cook_time_minutes, servings, difficulty,
                    author_name, edit_token_hash, is_hidden,
                    view_count, avg_rating, rating_count,
                    created_at, updated_at
             FROM recipes
             WHERE slug = :slug
             LIMIT 1'
        );
        $stmt->execute(['slug' => $slug]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$row) {
            $this->recordFailure($clientHash);
            throw new ForbiddenException();
        }

        $hash = (string) ($row['edit_token_hash'] ?? '');
        if ($hash === '' || !password_verify($token, $hash)) {
            $this->recordFailure($clientHash);
            throw new ForbiddenException();
        }

        return $row;
    }

    private function recordFailure(string $clientHash): void
    {
        $this->rateLimiter->consume(
            self::FAIL_ACTION,
            $clientHash,
            self::FAIL_MAX,
            self::FAIL_WINDOW,
            'Çok fazla hatalı deneme. Lütfen daha sonra tekrar dene.',
        );
    }
}
