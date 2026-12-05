<?php

declare(strict_types=1);

/**
 * uploads/ içinde DB'de karşılığı olmayan dosyaları listeler.
 * Varsayılan: sadece liste. Silmek için --delete
 *
 * Kullanım:
 *   php bin/find-orphan-uploads.php
 *   php bin/find-orphan-uploads.php --delete
 */

$root = dirname(__DIR__);
$envPath = $root . '/backend/.env';
$uploadsRoot = $root . '/backend/public/uploads';
$doDelete = in_array('--delete', $argv, true);

if (!is_file($envPath)) {
    fwrite(STDERR, "FAIL: backend/.env yok\n");
    exit(1);
}
if (!is_dir($uploadsRoot)) {
    fwrite(STDERR, "FAIL: uploads yok: {$uploadsRoot}\n");
    exit(1);
}

require $root . '/backend/src/Config.php';
require $root . '/backend/src/Database.php';
require $root . '/backend/src/Support/UploadPath.php';

use App\Config;
use App\Database;
use App\Support\UploadPath;

Config::load($envPath);
$pdo = Database::connection();

/**
 * @return list<string>
 */
function thumbRelsA5(string $coverRelative): array
{
    $base = pathinfo(str_replace('\\', '/', $coverRelative), PATHINFO_FILENAME);

    return [
        'covers/thumbs/' . $base . '.webp',
        'covers/thumbs/' . $base . '.jpg',
    ];
}

/** @var array<string, true> $referenced */
$referenced = [];
$stmt = $pdo->query('SELECT cover_image_path, video_path FROM recipes');
foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $r) {
    if (!empty($r['cover_image_path']) && is_string($r['cover_image_path'])) {
        $rel = str_replace('\\', '/', $r['cover_image_path']);
        $referenced[$rel] = true;
        foreach (thumbRelsA5($rel) as $t) {
            $referenced[$t] = true;
        }
    }
    if (!empty($r['video_path']) && is_string($r['video_path'])) {
        $referenced[str_replace('\\', '/', $r['video_path'])] = true;
    }
}

$orphans = [];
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
        if (is_file($abs) && !isset($referenced[$rel])) {
            $orphans[] = $rel;
        }
    }
}

foreach (scandir($uploadsRoot) ?: [] as $name) {
    if (!str_ends_with(strtolower($name), '.mp4')) {
        continue;
    }
    if (is_file($uploadsRoot . '/' . $name) && !isset($referenced[$name])) {
        $orphans[] = $name;
    }
}

fwrite(STDOUT, 'orphan_count=' . count($orphans) . ($doDelete ? ' mode=delete' : ' mode=list') . PHP_EOL);
foreach ($orphans as $rel) {
    fwrite(STDOUT, "  {$rel}\n");
    if ($doDelete) {
        UploadPath::deleteIfExists($rel);
        $rootMp4 = $uploadsRoot . '/' . $rel;
        if (!str_contains($rel, '/') && is_file($rootMp4)) {
            @unlink($rootMp4);
        }
    }
}

exit(0);
