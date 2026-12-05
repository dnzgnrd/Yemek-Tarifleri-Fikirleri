<?php

declare(strict_types=1);

/**
 * Mevcut kapaklar için eksik küçük sürümleri üretir.
 * Tekrar çalıştırılabilir: thumb varsa atlar.
 *
 * Kullanım: php backend/bin/make-thumbs.php
 */

if (PHP_SAPI !== 'cli') {
    fwrite(STDERR, "Bu betik yalnızca CLI'dan çalıştırılmalıdır.\n");
    exit(1);
}

require dirname(__DIR__) . '/src/bootstrap.php';

use App\Config;
use App\Database;
use App\Services\CoverUploader;

Config::load(dirname(__DIR__) . '/.env');

$pdo = Database::connection();
$stmt = $pdo->query(
    'SELECT id, slug, cover_image_path
     FROM recipes
     WHERE cover_image_path IS NOT NULL AND cover_image_path <> \'\'
     ORDER BY id ASC'
);
$rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

$uploader = new CoverUploader();
$created = 0;
$skipped = 0;
$failed = 0;

echo "Kapak küçük sürüm taraması başlıyor (" . count($rows) . " tarif)...\n";

foreach ($rows as $row) {
    $id = (int) $row['id'];
    $slug = (string) $row['slug'];
    $cover = (string) $row['cover_image_path'];

    $existing = CoverUploader::findThumbRelative($cover);
    if ($existing !== null) {
        echo "[atlandı] #{$id} {$slug} — zaten var: {$existing}\n";
        $skipped++;
        continue;
    }

    $made = $uploader->makeThumbForExistingCover($cover);
    if ($made === null) {
        echo "[hata] #{$id} {$slug} — thumb üretilemedi ({$cover})\n";
        $failed++;
        continue;
    }

    echo "[üretildi] #{$id} {$slug} → {$made}\n";
    $created++;
}

echo "\nÖzet: üretildi={$created}, atlandı={$skipped}, hata={$failed}\n";
exit($failed > 0 ? 2 : 0);
