<?php

declare(strict_types=1);

namespace App\Services;

use App\Database;
use App\Support\Text;
use PDO;

final class RecipeCreateValidator
{
    private const DIFFICULTY = [
        'kolay' => 'easy',
        'orta' => 'medium',
        'zor' => 'hard',
    ];

    /** @var list<string> */
    private array $bannedWords;

    public function __construct(?array $bannedWords = null)
    {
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
     * @param array<string, mixed> $input
     * @return array{
     *   title: string,
     *   description: string,
     *   category_id: int,
     *   ingredients: list<array{name: string, amount: ?string}>,
     *   steps: list<string>,
     *   prep_minutes: int,
     *   cook_minutes: int,
     *   servings: int,
     *   difficulty: string,
     *   author_name: string
     * }
     */
    public function validate(array $input): array
    {
        /** @var array<string, string> $errors */
        $errors = [];

        $title = Text::clean(isset($input['title']) ? (string) $input['title'] : '');
        $description = Text::clean(isset($input['description']) ? (string) $input['description'] : '');
        $author = Text::clean(isset($input['author_name']) ? (string) $input['author_name'] : '');
        $difficultyRaw = Text::clean(isset($input['difficulty']) ? (string) $input['difficulty'] : '');
        $difficultyRaw = mb_strtolower($difficultyRaw, 'UTF-8');

        if (mb_strlen($title, 'UTF-8') < 3 || mb_strlen($title, 'UTF-8') > 120) {
            $errors['title'] = 'Başlık 3-120 karakter olmalı.';
        }

        if (mb_strlen($description, 'UTF-8') > 1000) {
            $errors['description'] = 'Açıklama en fazla 1000 karakter olabilir.';
        }

        if (mb_strlen($author, 'UTF-8') < 2 || mb_strlen($author, 'UTF-8') > 40) {
            $errors['author_name'] = 'Yazar adı 2-40 karakter olmalı.';
        }

        $categoryId = filter_var($input['category_id'] ?? null, FILTER_VALIDATE_INT);
        if ($categoryId === false || $categoryId < 1) {
            $errors['category_id'] = 'Geçerli bir kategori seçin.';
        } elseif (!$this->categoryExists((int) $categoryId)) {
            $errors['category_id'] = 'Seçilen kategori bulunamadı.';
        }

        if (!isset(self::DIFFICULTY[$difficultyRaw])) {
            $errors['difficulty'] = 'Zorluk kolay, orta veya zor olmalı.';
        }

        $prep = $this->intInRange($input['prep_minutes'] ?? null, 0, 1440);
        if ($prep === null) {
            $errors['prep_minutes'] = 'Hazırlık süresi 0-1440 dakika olmalı.';
        }

        $cook = $this->intInRange($input['cook_minutes'] ?? null, 0, 1440);
        if ($cook === null) {
            $errors['cook_minutes'] = 'Pişirme süresi 0-1440 dakika olmalı.';
        }

        $servings = $this->intInRange($input['servings'] ?? null, 1, 100);
        if ($servings === null) {
            $errors['servings'] = 'Porsiyon 1-100 arasında olmalı.';
        }

        $ingredients = $this->parseIngredients($input['ingredients'] ?? null, $errors);
        $steps = $this->parseSteps($input['steps'] ?? null, $errors);

        $textBlob = $title . "\n" . $description . "\n" . $author . "\n"
            . implode("\n", array_map(static fn (array $i): string => $i['name'] . ' ' . ($i['amount'] ?? ''), $ingredients))
            . "\n" . implode("\n", $steps);

        if (Text::linkCount($textBlob) > 2) {
            $errors['links'] = 'Metinlerde en fazla 2 link olabilir.';
        }

        $banned = Text::containsBannedWord($textBlob, $this->bannedWords);
        if ($banned !== null) {
            $errors['content'] = 'Metinlerde uygunsuz ifade tespit edildi.';
        }

        if ($errors !== []) {
            throw new ValidationException($errors);
        }

        return [
            'title' => $title,
            'description' => $description,
            'category_id' => (int) $categoryId,
            'ingredients' => $ingredients,
            'steps' => $steps,
            'prep_minutes' => (int) $prep,
            'cook_minutes' => (int) $cook,
            'servings' => (int) $servings,
            'difficulty' => self::DIFFICULTY[$difficultyRaw],
            'author_name' => $author,
        ];
    }

    private function categoryExists(int $id): bool
    {
        $stmt = Database::connection()->prepare('SELECT 1 FROM categories WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $id]);

        return (bool) $stmt->fetchColumn();
    }

    private function intInRange(mixed $value, int $min, int $max): ?int
    {
        if ($value === null || $value === '') {
            return null;
        }
        if (is_string($value) && !preg_match('/^-?\d+$/', trim($value))) {
            return null;
        }
        $int = filter_var($value, FILTER_VALIDATE_INT);
        if ($int === false || $int < $min || $int > $max) {
            return null;
        }

        return $int;
    }

    /**
     * @param array<string, string> $errors
     * @return list<array{name: string, amount: ?string}>
     */
    private function parseIngredients(mixed $raw, array &$errors): array
    {
        $decoded = $this->decodeJsonArray($raw, 'ingredients', $errors);
        if ($decoded === null) {
            return [];
        }

        $count = count($decoded);
        if ($count < 1 || $count > 50) {
            $errors['ingredients'] = 'Malzeme listesi 1-50 öğe olmalı.';
            return [];
        }

        $items = [];
        foreach ($decoded as $item) {
            if (is_string($item)) {
                $name = Text::clean($item);
                if ($name === '' || mb_strlen($name, 'UTF-8') > 200) {
                    $errors['ingredients'] = 'Her malzeme 1-200 karakter olmalı.';
                    return [];
                }
                $items[] = ['name' => $name, 'amount' => null];
                continue;
            }

            if (!is_array($item)) {
                $errors['ingredients'] = 'Malzeme biçimi geçersiz.';
                return [];
            }

            $name = Text::clean(isset($item['name']) ? (string) $item['name'] : '');
            $amountRaw = isset($item['amount']) ? Text::clean((string) $item['amount']) : '';
            $amount = $amountRaw === '' ? null : $amountRaw;

            if ($name === '' || mb_strlen($name, 'UTF-8') > 200) {
                $errors['ingredients'] = 'Her malzeme adı 1-200 karakter olmalı.';
                return [];
            }
            if ($amount !== null && mb_strlen($amount, 'UTF-8') > 100) {
                $errors['ingredients'] = 'Malzeme miktarı en fazla 100 karakter olabilir.';
                return [];
            }

            $items[] = ['name' => $name, 'amount' => $amount];
        }

        return $items;
    }

    /**
     * @param array<string, string> $errors
     * @return list<string>
     */
    private function parseSteps(mixed $raw, array &$errors): array
    {
        $decoded = $this->decodeJsonArray($raw, 'steps', $errors);
        if ($decoded === null) {
            return [];
        }

        $count = count($decoded);
        if ($count < 1 || $count > 50) {
            $errors['steps'] = 'Adımlar 1-50 öğe olmalı.';
            return [];
        }

        $steps = [];
        foreach ($decoded as $item) {
            if (!is_string($item) && !(is_array($item) && isset($item['body']))) {
                $errors['steps'] = 'Adım biçimi geçersiz.';
                return [];
            }
            $body = is_string($item)
                ? Text::clean($item)
                : Text::clean((string) $item['body']);

            if ($body === '' || mb_strlen($body, 'UTF-8') > 2000) {
                $errors['steps'] = 'Her adım 1-2000 karakter olmalı.';
                return [];
            }
            $steps[] = $body;
        }

        return $steps;
    }

    /**
     * @param array<string, string> $errors
     * @return list<mixed>|null
     */
    private function decodeJsonArray(mixed $raw, string $field, array &$errors): ?array
    {
        if (is_array($raw)) {
            return array_values($raw);
        }

        if (!is_string($raw) || trim($raw) === '') {
            $errors[$field] = $field === 'ingredients'
                ? 'Malzeme listesi zorunludur.'
                : 'Adımlar zorunludur.';
            return null;
        }

        try {
            $decoded = json_decode($raw, true, 512, JSON_THROW_ON_ERROR);
        } catch (\JsonException $e) {
            $errors[$field] = 'JSON biçimi geçersiz.';
            if ((\App\Config::get('APP_DEBUG', 'false') === 'true')) {
                error_log(sprintf(
                    '[tarifler] json %s raw=%s err=%s',
                    $field,
                    bin2hex(substr((string) $raw, 0, 80)),
                    $e->getMessage()
                ));
            }
            return null;
        }

        if (!is_array($decoded)) {
            $errors[$field] = 'JSON bir dizi olmalı.';
            return null;
        }

        return array_values($decoded);
    }
}
