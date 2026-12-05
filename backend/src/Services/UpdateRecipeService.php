<?php

declare(strict_types=1);

namespace App\Services;

use App\Database;
use App\Repositories\RecipeRepository;
use App\Support\ClientHash;
use App\Support\Input;
use App\Support\Text;
use App\Support\UploadPath;

final class UpdateRecipeService
{
    public function __construct(
        private readonly RecipeAuth $auth = new RecipeAuth(),
        private readonly RecipeCreateValidator $validator = new RecipeCreateValidator(),
        private readonly CoverUploader $covers = new CoverUploader(),
        private readonly VideoUploader $videos = new VideoUploader(),
        private readonly RecipeRepository $recipes = new RecipeRepository(),
        private readonly RateLimiter $rateLimiter = new RateLimiter(),
    ) {
    }

    /**
     * @return array<string, mixed>
     */
    public function handle(string $slug): array
    {
        $this->assertPostSizeOk();

        $honeypot = Text::clean(isset($_POST['website']) ? (string) $_POST['website'] : '');
        if ($honeypot !== '') {
            error_log(sprintf('[tarifler] edit honeypot ip=%s', ClientHash::clientIp()));
            throw new HoneypotException();
        }

        // RecipeAuth: sahip CSRF+Origin veya admin
        $recipe = $this->auth->requireEditableRecipe($slug);
        $recipeId = (int) $recipe['id'];
        $data = $this->validator->validate($_POST);
        $coverRotate = Input::postCoverRotate();

        $updateKey = hash('sha256', ClientHash::fromRequest() . ':' . $slug);
        $this->rateLimiter->consume(
            'recipe_update',
            $updateKey,
            20,
            3600,
            'Çok fazla düzenleme. Lütfen bir süre sonra tekrar dene.',
        );

        $newFiles = [];
        $oldCover = $recipe['cover_image_path'] ?? null;
        $oldVideo = $recipe['video_path'] ?? null;
        $newCoverRel = null;
        $newVideoRel = null;
        $removeVideo = isset($_POST['remove_video']) && (string) $_POST['remove_video'] === '1';
        $committed = false;

        try {
            if ($this->hasUploadedFile('cover')) {
                $cover = $this->covers->store($_FILES['cover'], $coverRotate);
                $newFiles[] = $cover['absolutePath'];
                $newFiles[] = $cover['thumbAbsolutePath'];
                $newCoverRel = $cover['relativePath'];
            } elseif (
                $coverRotate !== 0
                && is_string($oldCover)
                && $oldCover !== ''
            ) {
                $cover = $this->covers->rotateExisting($oldCover, $coverRotate);
                $newFiles[] = $cover['absolutePath'];
                $newFiles[] = $cover['thumbAbsolutePath'];
                $newCoverRel = $cover['relativePath'];
            }

            if ($this->hasUploadedFile('video')) {
                $video = $this->videos->store($_FILES['video']);
                $newFiles[] = $video['absolutePath'];
                $newVideoRel = $video['relativePath'];
                $removeVideo = false;
            }

            $pdo = Database::connection();
            $pdo->beginTransaction();

            try {
                $coverPath = $newCoverRel ?? $oldCover;
                $videoPath = $oldVideo;
                if ($newVideoRel !== null) {
                    $videoPath = $newVideoRel;
                } elseif ($removeVideo) {
                    $videoPath = null;
                }

                $upd = $pdo->prepare(
                    'UPDATE recipes SET
                        category_id = :category_id,
                        title = :title,
                        description = :description,
                        cover_image_path = :cover,
                        video_path = :video,
                        prep_time_minutes = :prep,
                        cook_time_minutes = :cook,
                        servings = :servings,
                        difficulty = :difficulty,
                        author_name = :author,
                        updated_at = CURRENT_TIMESTAMP
                     WHERE id = :id'
                );
                $upd->execute([
                    'category_id' => $data['category_id'],
                    'title' => $data['title'],
                    'description' => $data['description'] !== '' ? $data['description'] : null,
                    'cover' => $coverPath,
                    'video' => $videoPath,
                    'prep' => $data['prep_minutes'],
                    'cook' => $data['cook_minutes'],
                    'servings' => $data['servings'],
                    'difficulty' => $data['difficulty'],
                    'author' => $data['author_name'],
                    'id' => $recipeId,
                ]);

                $pdo->prepare('DELETE FROM ingredients WHERE recipe_id = :id')->execute(['id' => $recipeId]);
                $pdo->prepare('DELETE FROM steps WHERE recipe_id = :id')->execute(['id' => $recipeId]);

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
                $committed = true;
            } catch (\Throwable $e) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw $e;
            }

            // DB başarılı → eski dosyaları sil
            if ($newCoverRel !== null && is_string($oldCover) && $oldCover !== $newCoverRel) {
                UploadPath::deleteIfExists($oldCover);
                CoverUploader::deleteThumbsForCover($oldCover);
            }
            if ($newVideoRel !== null && is_string($oldVideo) && $oldVideo !== $newVideoRel) {
                UploadPath::deleteIfExists($oldVideo);
            }
            if ($removeVideo && $newVideoRel === null && is_string($oldVideo)) {
                UploadPath::deleteIfExists($oldVideo);
            }

            $detail = $this->recipes->findDetailBySlugWithoutViewInc($slug);
            if ($detail === null) {
                throw new \RuntimeException('Güncellenen tarif okunamadı.');
            }

            return $detail;
        } catch (\Throwable $e) {
            if (!$committed) {
                $this->cleanupFiles($newFiles);
            }
            throw $e;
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

        return (int) ($_FILES[$key]['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE;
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
