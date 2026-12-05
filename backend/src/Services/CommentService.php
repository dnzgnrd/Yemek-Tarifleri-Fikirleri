<?php

declare(strict_types=1);

namespace App\Services;

use App\Repositories\CommentRepository;
use App\Repositories\RecipeRepository;
use App\Support\ClientHash;
use App\Support\Input;
use App\Support\Text;

final class CommentService
{
    /** @var list<string> */
    private array $bannedWords;

    public function __construct(
        private readonly CommentRepository $comments = new CommentRepository(),
        private readonly RecipeRepository $recipes = new RecipeRepository(),
        private readonly RateLimiter $rateLimiter = new RateLimiter(),
        ?array $bannedWords = null,
    ) {
        if ($bannedWords !== null) {
            $this->bannedWords = $bannedWords;
        } else {
            $path = dirname(__DIR__, 2) . '/config/banned_words.php';
            /** @var list<string> $words */
            $words = is_file($path) ? require $path : [];
            $this->bannedWords = $words;
        }
    }

    /**
     * @return array{items: list<array<string, mixed>>, page: int, per_page: int, total: int, total_pages: int}
     */
    public function list(string $slug, int $page, int $perPage): array
    {
        $recipeId = $this->recipes->findVisibleIdBySlug($slug);
        if ($recipeId === null) {
            throw new NotFoundException('Tarif bulunamadı.');
        }

        return $this->comments->listForRecipe($recipeId, $page, $perPage);
    }

    /**
     * @param array<string, mixed> $input
     * @return array<string, mixed>
     */
    public function create(string $slug, array $input): array
    {
        $honeypot = Text::clean(Input::bodyString($input, 'website', ''));
        if ($honeypot !== '') {
            $ip = ClientHash::clientIp();
            error_log(sprintf('[tarifler] comment honeypot ip=%s', $ip));
            throw new HoneypotException();
        }

        $recipeId = $this->recipes->findVisibleIdBySlug($slug);
        if ($recipeId === null) {
            throw new NotFoundException('Tarif bulunamadı.');
        }

        $clientHash = ClientHash::fromRequest();

        $author = Text::clean(Input::bodyString($input, 'author_name', ''));
        $body = Text::clean(Input::bodyString($input, 'body', ''));

        /** @var array<string, string> $errors */
        $errors = [];

        if (mb_strlen($author, 'UTF-8') < 2 || mb_strlen($author, 'UTF-8') > 40) {
            $errors['author_name'] = 'Yazar adı 2-40 karakter olmalı.';
        }
        if (mb_strlen($body, 'UTF-8') < 2 || mb_strlen($body, 'UTF-8') > 1000) {
            $errors['body'] = 'Yorum 2-1000 karakter olmalı.';
        }

        $parentId = null;
        if (array_key_exists('parent_id', $input) && $input['parent_id'] !== null && $input['parent_id'] !== '') {
            if (is_array($input['parent_id']) || is_object($input['parent_id'])) {
                throw new ValidationException(['parent_id' => 'parent_id parametresi metin (string) olmalı.']);
            }
            $parentId = filter_var($input['parent_id'], FILTER_VALIDATE_INT);
            if ($parentId === false || $parentId < 1) {
                $errors['parent_id'] = 'Geçersiz üst yorum.';
            } else {
                $parent = $this->comments->findVisibleTopLevel((int) $parentId, $recipeId);
                if ($parent === null) {
                    $errors['parent_id'] = 'Yanıt yalnızca aynı tarifteki üst düzey yoruma yapılabilir.';
                } else {
                    $parentId = (int) $parentId;
                }
            }
        }

        if ($errors === [] && Text::linkCount($body) > 2) {
            $errors['body'] = 'Yorumda en fazla 2 link olabilir.';
        }

        if ($errors === [] && Text::containsBannedWord($author . "\n" . $body, $this->bannedWords) !== null) {
            $errors['body'] = 'Yorumda uygunsuz ifade tespit edildi.';
        }

        if ($errors === [] && $this->isNonsensical($body)) {
            $errors['body'] = 'Yorum çok kısa veya anlamsız tekrar içeriyor.';
        }

        if ($errors === [] && $this->comments->hasDuplicateBody($recipeId, $clientHash, $body)) {
            $errors['body'] = 'Aynı yorumu tekrar gönderemezsiniz.';
        }

        if ($errors !== []) {
            throw new ValidationException($errors);
        }

        $this->rateLimiter->consume(
            'comment_create',
            $clientHash,
            5,
            60,
            'Çok fazla yorum. Lütfen bir süre sonra tekrar dene.',
        );

        return $this->comments->create($recipeId, $parentId, $author, $body, $clientHash);
    }

    private function isNonsensical(string $body): bool
    {
        $compact = preg_replace('/\s+/u', '', $body) ?? '';
        if ($compact === '') {
            return true;
        }

        if (preg_match('/^(.)\1{3,}$/u', $compact) === 1) {
            return true;
        }

        $chars = preg_split('//u', $compact, -1, PREG_SPLIT_NO_EMPTY) ?: [];
        $len = count($chars);
        if ($len >= 4) {
            $counts = array_count_values($chars);
            $max = max($counts);
            if ($max / $len >= 0.8) {
                return true;
            }
        }

        return false;
    }
}
