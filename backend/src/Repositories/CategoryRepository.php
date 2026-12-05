<?php

declare(strict_types=1);

namespace App\Repositories;

use App\Database;
use PDO;

final class CategoryRepository
{
    public function all(): array
    {
        $sql = 'SELECT id, name, slug, sort_order
                FROM categories
                ORDER BY sort_order ASC, name ASC';

        $stmt = Database::connection()->query($sql);
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        return array_map(static function (array $row): array {
            return [
                'id' => (int) $row['id'],
                'name' => $row['name'],
                'slug' => $row['slug'],
            ];
        }, $rows);
    }
}
