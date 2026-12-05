<?php

declare(strict_types=1);

/**
 * Seed dışı test tariflerini + orphan upload dosyalarını temizler.
 * Seed id 1–6 korunur.
 *
 * Varsayılan: dry-run (sadece listeler).
 * Silmek için: --confirm
 * APP_ENV=production iken reddedilir.
 *
 * Kullanım:
 *   C:\xampp\php\php.exe backend/dev-tools/cleanup-test-recipes.php
 *   C:\xampp\php\php.exe backend/dev-tools/cleanup-test-recipes.php --confirm
 */

require __DIR__ . '/DevToolGuard.php';
require dirname(__DIR__) . '/src/bootstrap.php';

use App\Config;
use App\Database;
use App\Services\RecipeHardDelete;
use App\Support\UploadPath;

$envPath = dirname(__DIR__) . '/.env';
DevToolGuard::assertNotProduction($envPath);
$confirm = DevToolGuard::hasConfirm($argv);
DevToolGuard::requireConfirmOrDryRun($confirm, 'tarif/rapor/orphan silinecek');

Config::load($envPath);

$pdo = Database::connection();
$hardDelete = new RecipeHardDelete();
$uploadsRoot = dirname(__DIR__) . '/public/uploads';

/**
 * @return list<string>
 */
function thumbRels(string $coverRelative): array
{
    $base = pathinfo(str_replace('\\', '/', $coverRelative), PATHINFO_FILENAME);

    return [
        'covers/thumbs/' . $base . '.webp',
        'covers/thumbs/' . $base . '.jpg',
    ];
}

$keepIds = [1, 2, 3, 4, 5, 6];
$placeholders = implode(',', array_fill(0, count($keepIds), '?'));

$stmt = $pdo->prepare(
    "SELECT id, title, slug, cover_image_path, video_path
     FROM recipes
     WHERE id NOT IN ({$placeholders})
     ORDER BY id"
);
$stmt->execute($keepIds);
$toDelete = $stmt->fetchAll(PDO::FETCH_ASSOC);

fwrite(STDOUT, 'Silinecek tarif adayı: ' . count($toDelete) . PHP_EOL);
foreach ($toDelete as $row) {
    fwrite(STDOUT, "  - #{$row['id']} {$row['title']} ({$row['slug']})\n");
}
fwrite(STDOUT, "Ayrıca: reports tablosu boşaltılacak; seed id=2 video_path NULL; demo-sutlac.mp4; orphan uploads\n");

if (!$confirm) {
    fwrite(STDOUT, "DRY-RUN bitti. Silmek için --confirm ile tekrar çalıştır.\n");
    exit(0);
}

foreach ($toDelete as $row) {
    $hardDelete->deleteRow($row);
    fwrite(STDOUT, "  silindi #{$row['id']} {$row['title']}\n");
}

$pdo->exec('UPDATE recipes SET video_path = NULL WHERE id = 2');
$demo = $uploadsRoot . '/demo-sutlac.mp4';
if (is_file($demo)) {
    @unlink($demo);
    fwrite(STDOUT, "demo-sutlac.mp4 silindi\n");
}

$pdo->exec('DELETE FROM reports');
fwrite(STDOUT, "reports temizlendi\n");

/** @var array<string, true> $referenced */
$referenced = [];
$refStmt = $pdo->query('SELECT cover_image_path, video_path FROM recipes');
foreach ($refStmt->fetchAll(PDO::FETCH_ASSOC) as $r) {
    if (!empty($r['cover_image_path']) && is_string($r['cover_image_path'])) {
        $referenced[$r['cover_image_path']] = true;
        foreach (thumbRels($r['cover_image_path']) as $thumb) {
            $referenced[$thumb] = true;
        }
    }
    if (!empty($r['video_path']) && is_string($r['video_path'])) {
        $referenced[$r['video_path']] = true;
    }
}

$orphanCount = 0;
foreach (['covers', 'covers/thumbs', 'videos'] as $dir) {
    $absDir = $uploadsRoot . '/' . $dir;
    if (!is_dir($absDir)) {
        continue;
    }
    foreach (scandir($absDir) ?: [] as $name) {
        if ($name === '.' || $name === '..' || str_starts_with($name, '.')) {
            continue;
        }
        $rel = $dir . '/' . $name;
        $abs = $absDir . '/' . $name;
        if (!is_file($abs)) {
            continue;
        }
        if (!isset($referenced[$rel])) {
            UploadPath::deleteIfExists($rel);
            $orphanCount++;
            fwrite(STDOUT, "  orphan: {$rel}\n");
        }
    }
}

foreach (scandir($uploadsRoot) ?: [] as $name) {
    if (!str_ends_with(strtolower($name), '.mp4')) {
        continue;
    }
    if (!isset($referenced[$name]) && is_file($uploadsRoot . '/' . $name)) {
        @unlink($uploadsRoot . '/' . $name);
        $orphanCount++;
        fwrite(STDOUT, "  orphan: {$name}\n");
    }
}

fwrite(STDOUT, "orphan silinen: {$orphanCount}\n");
fwrite(STDOUT, "PASS\n");
