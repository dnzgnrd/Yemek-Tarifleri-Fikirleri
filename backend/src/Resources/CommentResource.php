<?php

declare(strict_types=1);

namespace App\Resources;

/**
 * Yorum API alanları. Asla: ip_hash, voter_hash, edit_token_hash
 */
final class CommentResource
{
    /**
     * @param array<string, mixed> $row
     * @param list<array<string, mixed>> $replies
     * @return array<string, mixed>
     */
    public static function item(array $row, array $replies = []): array
    {
        $item = [
            'id' => (int) $row['id'],
            'parent_id' => $row['parent_id'] !== null ? (int) $row['parent_id'] : null,
            'author_name' => $row['author_name'],
            'body' => $row['body'],
            'created_at' => $row['created_at'],
        ];

        if ($replies !== []) {
            $item['replies'] = array_map(
                static fn (array $reply): array => self::item($reply),
                $replies
            );
        }

        return $item;
    }
}
