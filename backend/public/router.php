<?php

declare(strict_types=1);

/**
 * php -S router (yalnızca acil / smoke).
 * .htaccess okunmaz; uploads altındaki PHP çalıştırmayı burada engelleriz.
 *
 * Asıl yerel sunucu: XAMPP Apache + tarifler.local
 *   php -S 127.0.0.1:8080 -t public public/router.php
 */

$uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$uri = rawurldecode($uri);

// uploads içinde script çalıştırma — .htaccess yerine emniyet ağı
if (preg_match('#^/uploads/#i', $uri) && preg_match('#\.(?:php\d*|phtml|phar)$#i', $uri)) {
    http_response_code(403);
    header('Content-Type: text/plain; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    echo 'Forbidden';
    return true;
}

$file = __DIR__ . $uri;

// Statik dosya (görsel/video): built-in server'a bırak
if ($uri !== '/' && is_file($file) && !preg_match('#\.php$#i', $file)) {
    return false;
}

require __DIR__ . '/index.php';
return true;
