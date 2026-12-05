<?php

declare(strict_types=1);

namespace App\Resources;

use App\Services\CoverUploader;

/**
 * Tarif API cevap alanlarını tek yerde seçer.
 * Asla: edit_token_hash, voter_hash, ip_hash, reporter_hash
 */
final class RecipeResource
{
    /**
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    public static function summary(array $row): array
    {
        $ratingCount = (int) ($row['rating_count'] ?? 0);
        $cover = $row['cover_image_path'] ?? null;
        $video = $row['video_path'] ?? null;

        $userId = self::nullableInt($row['user_id'] ?? null);

        return [
            'id' => (int) $row['id'],
            'userId' => $userId,
            'isLegacy' => $userId === null,
            'title' => $row['title'],
            'slug' => $row['slug'],
            'coverImageUrl' => self::publicUploadUrl($cover),
            'cover_thumb' => self::coverThumbUrl(is_string($cover) ? $cover : null),
            'videoUrl' => self::publicUploadUrl($video),
            'categoryId' => self::nullableInt($row['category_id'] ?? null),
            'categoryName' => $row['category_name'] ?? null,
            'categorySlug' => $row['category_slug'] ?? null,
            'prepTimeMinutes' => self::nullableInt($row['prep_time_minutes'] ?? null),
            'cookTimeMinutes' => self::nullableInt($row['cook_time_minutes'] ?? null),
            'servings' => self::nullableInt($row['servings'] ?? null),
            'difficulty' => $row['difficulty'] ?? null,
            'averageRating' => $ratingCount > 0 ? round((float) $row['average_rating'], 1) : null,
            'ratingCount' => $ratingCount,
            'viewCount' => (int) ($row['view_count'] ?? 0),
            'isHidden' => (bool) ($row['is_hidden'] ?? false),
            'createdAt' => $row['created_at'],
            'updatedAt' => $row['updated_at'] ?? $row['created_at'],
        ];
    }

    /**
     * @param array<string, mixed> $row
     * @param list<array<string, mixed>> $ingredients
     * @param list<array<string, mixed>> $steps
     * @return array<string, mixed>
     */
    public static function detail(array $row, array $ingredients, array $steps, int $commentCount = 0): array
    {
        $summary = self::summary($row);
        $video = $row['video_path'] ?? null;

        return array_merge($summary, [
            'description' => $row['description'] ?? null,
            'authorName' => $row['author_name'] ?? null,
            'videoUrl' => self::publicUploadUrl($video),
            'videoPath' => $video,
            'comment_count' => $commentCount,
            'ingredients' => array_map(static function (array $item): array {
                return [
                    'id' => (int) $item['id'],
                    'name' => $item['name'],
                    'amount' => $item['amount'],
                    'sortOrder' => (int) $item['sort_order'],
                ];
            }, $ingredients),
            'steps' => array_map(static function (array $item): array {
                return [
                    'id' => (int) $item['id'],
                    'body' => $item['body'],
                    'sortOrder' => (int) $item['sort_order'],
                ];
            }, $steps),
        ]);
    }

    /**
     * Arama önerisi satırı — hash/token yok.
     *
     * @param array<string, mixed> $row
     * @return array{slug: string, title: string, cover_thumb: ?string, has_video: bool, category: array{name: ?string, slug: ?string}}
     */
    public static function suggest(array $row): array
    {
        $cover = $row['cover_image_path'] ?? null;
        $video = $row['video_path'] ?? null;

        return [
            'slug' => (string) $row['slug'],
            'title' => (string) $row['title'],
            'cover_thumb' => self::coverThumbUrl(is_string($cover) ? $cover : null),
            'has_video' => is_string($video) && $video !== '',
            'category' => [
                'name' => isset($row['category_name']) ? (string) $row['category_name'] : null,
                'slug' => isset($row['category_slug']) ? (string) $row['category_slug'] : null,
            ],
        ];
    }

    private static function coverThumbUrl(?string $coverPath): ?string
    {
        if ($coverPath === null || $coverPath === '') {
            return null;
        }

        $thumb = CoverUploader::findThumbRelative($coverPath);

        return self::publicUploadUrl($thumb);
    }

    private static function publicUploadUrl(mixed $path): ?string
    {
        if ($path === null || $path === '') {
            return null;
        }

        return '/uploads/' . ltrim((string) $path, '/');
    }

    private static function nullableInt(mixed $value): ?int
    {
        return $value === null || $value === '' ? null : (int) $value;
    }
}
