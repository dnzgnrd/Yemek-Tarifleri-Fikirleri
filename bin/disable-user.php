<?php

declare(strict_types=1);

/**
 * Kullanıcıyı kapatır (is_disabled=1) ve oturumlarını siler.
 *
 * Kullanım:
 *   php bin/disable-user.php --username=alice
 *   php bin/disable-user.php --id=12
 *
 * system kullanıcısı kapatılmaz (zaten kapalı).
 */

$root = dirname(__DIR__);
$envPath = $root . '/backend/.env';
if (!is_file($envPath)) {
    fwrite(STDERR, "FAIL: backend/.env yok\n");
    exit(1);
}

require $root . '/backend/src/bootstrap.php';

use App\Config;
use App\Services\DisableUserService;
use App\Services\NotFoundException;
use App\Services\ValidationException;

Config::load($envPath);

$username = null;
$id = null;
foreach ($argv as $arg) {
    if (str_starts_with($arg, '--username=')) {
        $username = substr($arg, strlen('--username='));
    }
    if (str_starts_with($arg, '--id=')) {
        $id = (int) substr($arg, strlen('--id='));
    }
}

if (($username === null || $username === '') && ($id === null || $id < 1)) {
    fwrite(STDERR, "Kullanım: php bin/disable-user.php --username=NAME | --id=N\n");
    exit(1);
}

$svc = new DisableUserService();

try {
    // CLI: admin token yok — requireAdmin=false
    $result = $username !== null && $username !== ''
        ? $svc->disableByUsername($username, false)
        : $svc->disableById((int) $id, false);
    fwrite(STDOUT, gmdate('c') . ' disabled id=' . $result['id'] . ' user=' . $result['username'] . "\n");
    exit(0);
} catch (NotFoundException $e) {
    fwrite(STDERR, 'FAIL: ' . $e->getMessage() . "\n");
    exit(2);
} catch (ValidationException $e) {
    fwrite(STDERR, 'FAIL: ' . json_encode($e->errors(), JSON_UNESCAPED_UNICODE) . "\n");
    exit(3);
} catch (Throwable $e) {
    fwrite(STDERR, 'FAIL: ' . $e->getMessage() . "\n");
    exit(1);
}
