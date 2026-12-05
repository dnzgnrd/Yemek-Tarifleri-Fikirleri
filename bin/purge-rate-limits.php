<?php

declare(strict_types=1);

/**
 * Veri azaltma / temizlik (cron):
 *   1) 2 günden eski rate_limits satırlarını siler
 *   2) status=resolved raporlarda reporter_hash → NULL
 *   3) 90 günden eski yorumlarda ip_hash → NULL
 *
 * Kullanım (sunucu):
 *   php bin/purge-rate-limits.php
 *   php /var/www/tarifler/bin/purge-rate-limits.php
 *
 * Yer tutucu yollar; gerçek deploy yolunu docs/DEPLOY.md ile hizala.
 * Migration: database/migrations/2026-12-05_reporter_hash_nullable.sql
 */

$root = dirname(__DIR__);
$envPath = $root . '/backend/.env';
if (!is_file($envPath)) {
    fwrite(STDERR, "FAIL: backend/.env yok\n");
    exit(1);
}

require $root . '/backend/src/Config.php';
require $root . '/backend/src/Database.php';

use App\Config;
use App\Database;

Config::load($envPath);
$pdo = Database::connection();

$stmt = $pdo->prepare(
    'DELETE FROM rate_limits WHERE window_started_at < (NOW() - INTERVAL 2 DAY)'
);
$stmt->execute();
$purgedLimits = $stmt->rowCount();

$stmt = $pdo->prepare(
    'UPDATE reports SET reporter_hash = NULL
     WHERE status = \'resolved\' AND reporter_hash IS NOT NULL'
);
$stmt->execute();
$nulledReporters = $stmt->rowCount();

$stmt = $pdo->prepare(
    'UPDATE comments SET ip_hash = NULL
     WHERE ip_hash IS NOT NULL
       AND created_at < (NOW() - INTERVAL 90 DAY)'
);
$stmt->execute();
$nulledCommentIps = $stmt->rowCount();

fwrite(
    STDOUT,
    gmdate('c')
    . " purged_rate_limits={$purgedLimits}"
    . " nulled_resolved_reporter_hash={$nulledReporters}"
    . " nulled_old_comment_ip_hash={$nulledCommentIps}\n"
);
exit(0);
