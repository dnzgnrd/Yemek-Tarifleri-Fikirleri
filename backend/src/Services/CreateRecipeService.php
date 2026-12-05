<?php

declare(strict_types=1);

namespace App\Services;

use App\Config;
use App\Database;
use App\Support\ClientHash;
use App\Support\Input;
use App\Support\Slug;
use App\Support\Text;

final class CreateRecipeService
{
    public function __construct(
        private readonly RecipeCreateValidator $validator = new RecipeCreateValidator(),
        private readonly CoverUploader $covers = new CoverUploader(),
        private readonly VideoUploader $videos = new VideoUploader(),
        private readonly RateLimiter $rateLimiter = new RateLimiter(),
        private readonly AuthSession $session = new AuthSession(),
    ) {
    }

    /**
     * @return array{slug: string}
     */
    public function handle(): array
    {
        $user = $this->session->requireUser();
        $this->session->requireCsrfAndOrigin();

        $this->assertPostSizeOk();

        $honeypot = Text::clean(isset($_POST['website']) ? (string) $_POST['website'] : '');
        if ($honeypot !== '') {
            $ip = ClientHash::clientIp();
            error_log(sprintf('[tarifler] honeypot tetiklendi ip=%s ua=%s', $ip, $_SERVER['HTTP_USER_AGENT'] ?? ''));
            throw new HoneypotException();
        }

        $data = $this->validator->validate($_POST);
        $coverRotate = Input::postCoverRotate();

        if (!isset($_FILES['cover']) || !is_array($_FILES['cover'])) {
            throw new ValidationException(['cover' => 'Kapak görseli zorunludur.']);
        }

        $this->assertGlobalCreateAllowed();
        $this->assertDiskSpace();

        // Girişli: IP saatte 10 (CGNAT); kullanıcı başına günlük limit
        $ipMax = Config::int('RECIPE_CREATE_PER_HOUR', 10);
        if ($ipMax < 1) {
            $ipMax = 10;
        }
        $this->rateLimiter->consume(
            'recipe_create',
            ClientHash::fromRequest(),
            $ipMax,
            3600,
        );

        $userMax = Config::int('USER_CREATE_PER_DAY', 10);
        if ($userMax < 1) {
            $userMax = 10;
        }
        $userHash = hash('sha256', 'user:' . $user['id']);
        $this->rateLimiter->consume(
            'recipe_create_user',
            $userHash,
            $userMax,
            86400,
            'Bugünkü tarif ekleme sınırına ulaştın. Yarın tekrar dene.',
        );

        $savedFiles = [];

        try {
            $cover = $this->covers->store($_FILES['cover'], $coverRotate);
            $savedFiles[] = $cover['absolutePath'];
            $savedFiles[] = $cover['thumbAbsolutePath'];

            $videoPath = null;
            if ($this->hasUploadedFile('video')) {
                $video = $this->videos->store($_FILES['video']);
                $savedFiles[] = $video['absolutePath'];
                $videoPath = $video['relativePath'];
            }

            $slug = Slug::unique($data['title']);

            $pdo = Database::connection();
            $pdo->beginTransaction();

            try {
                $stmt = $pdo->prepare(
                    'INSERT INTO recipes (
                        user_id, category_id, title, slug, description,
                        cover_image_path, video_path,
                        prep_time_minutes, cook_time_minutes, servings, difficulty,
                        author_name, is_hidden, view_count
                     ) VALUES (
                        :user_id, :category_id, :title, :slug, :description,
                        :cover, :video,
                        :prep, :cook, :servings, :difficulty,
                        :author, 0, 0
                     )'
                );
                $stmt->execute([
                    'user_id' => $user['id'],
                    'category_id' => $data['category_id'],
                    'title' => $data['title'],
                    'slug' => $slug,
                    'description' => $data['description'] !== '' ? $data['description'] : null,
                    'cover' => $cover['relativePath'],
                    'video' => $videoPath,
                    'prep' => $data['prep_minutes'],
                    'cook' => $data['cook_minutes'],
                    'servings' => $data['servings'],
                    'difficulty' => $data['difficulty'],
                    'author' => $data['author_name'],
                ]);

                $recipeId = (int) $pdo->lastInsertId();

                $ing = $pdo->prepare(
                    'INSERT INTO ingredients (recipe_id, name, amount, sort_order)
                     VALUES (:recipe_id, :name, :amount, :sort_order)'
                );
                foreach ($data['ingredients'] as $index => $item) {
                    $ing->execute([
                        'recipe_id' => $recipeId,
                        'name' => $item['name'],
                        'amount' => $item['amount'],
                        'sort_order' => $index + 1,
                    ]);
                }

                $step = $pdo->prepare(
                    'INSERT INTO steps (recipe_id, body, sort_order)
                     VALUES (:recipe_id, :body, :sort_order)'
                );
                foreach ($data['steps'] as $index => $body) {
                    $step->execute([
                        'recipe_id' => $recipeId,
                        'body' => $body,
                        'sort_order' => $index + 1,
                    ]);
                }

                $pdo->commit();
            } catch (\Throwable $e) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw $e;
            }

            return [
                'slug' => $slug,
            ];
        } catch (\Throwable $e) {
            $this->cleanupFiles($savedFiles);
            throw $e;
        }
    }

    private function assertGlobalCreateAllowed(): void
    {
        $max = Config::int('GLOBAL_CREATE_PER_DAY', 200);
        if ($max < 1) {
            $max = 200;
        }

        try {
            $this->rateLimiter->consume('recipe_create_global', 'global', $max, 86400);
        } catch (RateLimitException $e) {
            throw new ServiceUnavailableException(
                $e->retryAfter(),
                'Şu an yeni tarif alınamıyor, daha sonra tekrar dene.',
            );
        }
    }

    private function assertDiskSpace(): void
    {
        $minMb = Config::int('MIN_FREE_DISK_MB', 2048);
        if ($minMb < 1) {
            return;
        }

        $uploadsRoot = dirname(__DIR__, 2) . '/public/uploads';
        if (!is_dir($uploadsRoot)) {
            @mkdir($uploadsRoot, 0755, true);
        }
        $free = @disk_free_space($uploadsRoot);
        if ($free === false) {
            return;
        }

        // MB cinsinden karşılaştır (byte çarpımında taşma / float riski olmasın).
        $freeMb = (int) floor(((float) $free) / 1048576.0);
        if ($freeMb < $minMb) {
            throw new ServiceUnavailableException(
                3600,
                'Şu an yeni tarif alınamıyor, daha sonra tekrar dene.',
            );
        }
    }

    private function assertPostSizeOk(): void
    {
        $contentLength = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
        if (
            $contentLength > 0
            && count($_POST) === 0
            && (!isset($_FILES) || count($_FILES) === 0)
        ) {
            throw new PayloadTooLargeException('Dosya çok büyük');
        }
    }

    private function hasUploadedFile(string $key): bool
    {
        if (!isset($_FILES[$key]) || !is_array($_FILES[$key])) {
            return false;
        }
        $err = $_FILES[$key]['error'] ?? UPLOAD_ERR_NO_FILE;
        return (int) $err !== UPLOAD_ERR_NO_FILE;
    }

    /**
     * @param list<string> $paths
     */
    private function cleanupFiles(array $paths): void
    {
        foreach ($paths as $path) {
            if (is_string($path) && $path !== '' && is_file($path)) {
                @unlink($path);
            }
        }
    }
}
