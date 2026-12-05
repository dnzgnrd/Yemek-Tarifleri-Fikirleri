<?php

declare(strict_types=1);

namespace App\Support;

use App\Database;
use PDO;

final class Slug
{
    public static function fromTitle(string $title): string
    {
        $map = [
            'ş' => 's', 'Ş' => 's',
            'ğ' => 'g', 'Ğ' => 'g',
            'ı' => 'i', 'İ' => 'i', 'I' => 'i',
            'ö' => 'o', 'Ö' => 'o',
            'ü' => 'u', 'Ü' => 'u',
            'ç' => 'c', 'Ç' => 'c',
        ];

        $slug = strtr($title, $map);
        $slug = mb_strtolower($slug, 'UTF-8');
        $slug = preg_replace('/[^a-z0-9]+/u', '-', $slug) ?? '';
        $slug = trim($slug, '-');

        return $slug !== '' ? $slug : 'tarif';
    }

    public static function unique(string $base, ?int $excludeRecipeId = null): string
    {
        $base = self::fromTitle($base);
        $candidate = $base;
        $n = 2;

        $pdo = Database::connection();
        $sql = 'SELECT 1 FROM recipes WHERE slug = :slug';
        if ($excludeRecipeId !== null) {
            $sql .= ' AND id <> :id';
        }
        $sql .= ' LIMIT 1';

        while (true) {
            $stmt = $pdo->prepare($sql);
            $params = ['slug' => $candidate];
            if ($excludeRecipeId !== null) {
                $params['id'] = $excludeRecipeId;
            }
            $stmt->execute($params);
            if (!$stmt->fetchColumn()) {
                return $candidate;
            }
            $candidate = $base . '-' . $n;
            $n++;
        }
    }
}
