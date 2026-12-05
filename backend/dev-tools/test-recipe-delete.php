<?php

declare(strict_types=1);

/**
 * Canlı silme testi (yalnızca local): kapak + yorum + puan + rapor + dosyalar.
 * APP_ENV=production → reddedilir.
 * Varsayılan dry-run: ne yapacağını anlatır, HTTP çağrısı yapmaz.
 * Çalıştırmak için: --confirm
 *
 * Kullanım:
 *   C:\xampp\php\php.exe backend/dev-tools/test-recipe-delete.php
 *   C:\xampp\php\php.exe backend/dev-tools/test-recipe-delete.php --confirm
 */

require __DIR__ . '/DevToolGuard.php';

$envPath = dirname(__DIR__) . '/.env';
DevToolGuard::assertNotProduction($envPath);
$confirm = DevToolGuard::hasConfirm($argv);
DevToolGuard::requireConfirmOrDryRun($confirm, 'geçici tarif oluşturulup silinecek');

if (!$confirm) {
    fwrite(STDOUT, "DRY-RUN: Tarif oluştur → yorum/puan/rapor → DELETE → DB+dosya doğrula.\n");
    fwrite(STDOUT, "API: http://tarifler.local (yerel). --confirm ile çalıştır.\n");
    exit(0);
}

$base = 'http://tarifler.local';
$uploadsRoot = dirname(__DIR__) . '/public/uploads';

function fail(string $msg): never
{
    fwrite(STDERR, "FAIL: {$msg}\n");
    exit(1);
}

function ok(string $msg): void
{
    fwrite(STDOUT, "OK: {$msg}\n");
}

/**
 * @param array<string, mixed>|null $json
 * @param list<string> $headers
 * @return array{status:int, body:mixed, raw:string}
 */
function httpJson(string $method, string $url, ?array $json = null, array $headers = []): array
{
    $ch = curl_init($url);
    $hdrs = array_merge(['Accept: application/json'], $headers);
    $opts = [
        CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HEADER => true,
    ];
    if ($json !== null) {
        $body = json_encode($json, JSON_UNESCAPED_UNICODE);
        $hdrs[] = 'Content-Type: application/json';
        $opts[CURLOPT_POSTFIELDS] = $body;
    }
    $opts[CURLOPT_HTTPHEADER] = $hdrs;
    curl_setopt_array($ch, $opts);
    $raw = curl_exec($ch);
    if ($raw === false) {
        fail('curl: ' . curl_error($ch));
    }
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $headerSize = (int) curl_getinfo($ch, CURLINFO_HEADER_SIZE);
    curl_close($ch);
    $body = substr((string) $raw, $headerSize);
    $decoded = json_decode($body, true);

    return ['status' => $status, 'body' => is_array($decoded) ? $decoded : null, 'raw' => $body];
}

$coverPath = __DIR__ . '/_cover.jpg';
if (!is_file($coverPath)) {
    if (!function_exists('imagecreatetruecolor')) {
        fail('GD yok ve _cover.jpg bulunamadı');
    }
    $im = imagecreatetruecolor(64, 64);
    $c = imagecolorallocate($im, 200, 80, 40);
    imagefilledrectangle($im, 0, 0, 63, 63, $c);
    imagejpeg($im, $coverPath, 85);
    imagedestroy($im);
}

$boundary = '----del' . bin2hex(random_bytes(4));
$fields = [
    'title' => 'Silme Test ' . bin2hex(random_bytes(3)),
    'description' => 'Silme testi için geçici tarif',
    'category_id' => '1',
    'ingredients' => json_encode(['un', 'su'], JSON_UNESCAPED_UNICODE),
    'steps' => json_encode(['Karıştır', 'Pişir'], JSON_UNESCAPED_UNICODE),
    'prep_minutes' => '5',
    'cook_minutes' => '10',
    'servings' => '2',
    'difficulty' => 'kolay',
    'author_name' => 'Silme Test',
    'website' => '',
];
$body = '';
foreach ($fields as $name => $value) {
    $body .= "--{$boundary}\r\nContent-Disposition: form-data; name=\"{$name}\"\r\n\r\n{$value}\r\n";
}
$fileBin = file_get_contents($coverPath);
$body .= "--{$boundary}\r\nContent-Disposition: form-data; name=\"cover\"; filename=\"cover.jpg\"\r\nContent-Type: image/jpeg\r\n\r\n{$fileBin}\r\n";
$body .= "--{$boundary}--\r\n";

$ch = curl_init("{$base}/api/recipes");
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HTTPHEADER => [
        'Accept: application/json',
        "Content-Type: multipart/form-data; boundary={$boundary}",
    ],
    CURLOPT_POSTFIELDS => $body,
]);
$createRaw = curl_exec($ch);
$createStatus = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);

$create = json_decode((string) $createRaw, true);
if ($createStatus !== 201 || !isset($create['data']['slug'], $create['data']['edit_token'])) {
    fail("tarif oluşturulamadı ({$createStatus}): {$createRaw}");
}

$slug = $create['data']['slug'];
$token = $create['data']['edit_token'];
ok("tarif oluşturuldu: {$slug}");

$mysqli = new mysqli('127.0.0.1', 'root', '', 'tarifler');
if ($mysqli->connect_error) {
    fail('mysql: ' . $mysqli->connect_error);
}
$mysqli->set_charset('utf8mb4');
$stmt = $mysqli->prepare('SELECT id, cover_image_path, video_path FROM recipes WHERE slug = ? LIMIT 1');
$stmt->bind_param('s', $slug);
$stmt->execute();
$row = $stmt->get_result()->fetch_assoc();
$stmt->close();
if (!$row) {
    fail('tarif DB’de yok');
}
$recipeId = (int) $row['id'];
$coverRel = (string) $row['cover_image_path'];
$coverAbs = $uploadsRoot . '/' . ltrim($coverRel, '/');
if (!is_file($coverAbs)) {
    fail("kapak dosyası yok: {$coverAbs}");
}
ok("kapak dosyası var: {$coverRel}");

$thumbBase = pathinfo($coverRel, PATHINFO_FILENAME);
$thumbCandidates = [
    $uploadsRoot . '/covers/thumbs/' . $thumbBase . '.webp',
    $uploadsRoot . '/covers/thumbs/' . $thumbBase . '.jpg',
];
$thumbFound = null;
foreach ($thumbCandidates as $t) {
    if (is_file($t)) {
        $thumbFound = $t;
        break;
    }
}
if ($thumbFound) {
    ok('thumb var');
} else {
    fwrite(STDOUT, "WARN: thumb bulunamadı (opsiyonel)\n");
}

$c = httpJson('POST', "{$base}/api/recipes/" . rawurlencode($slug) . '/comments', [
    'author_name' => 'Test Yorum',
    'body' => 'Silme testi yorumu ' . bin2hex(random_bytes(2)),
    'website' => '',
]);
if ($c['status'] !== 201 && $c['status'] !== 200) {
    fail('yorum eklenemedi: ' . $c['raw']);
}
$commentId = (int) ($c['body']['id'] ?? 0);
if ($commentId < 1) {
    fail('yorum id yok');
}
ok("yorum #{$commentId}");

$r = httpJson('POST', "{$base}/api/recipes/" . rawurlencode($slug) . '/rating', [
    'score' => 4,
]);
if ($r['status'] < 200 || $r['status'] >= 300) {
    fail('puan eklenemedi: ' . $r['raw']);
}
ok('puan eklendi');

$rep1 = httpJson('POST', "{$base}/api/reports", [
    'target_type' => 'recipe',
    'target_id' => $recipeId,
    'reason' => 'spam',
    'website' => '',
]);
if ($rep1['status'] !== 201) {
    fail('tarif raporu: ' . $rep1['raw']);
}
$rep2 = httpJson('POST', "{$base}/api/reports", [
    'target_type' => 'comment',
    'target_id' => $commentId,
    'reason' => 'spam',
    'website' => '',
]);
if ($rep2['status'] !== 201) {
    fail('yorum raporu: ' . $rep2['raw']);
}
ok('raporlar eklendi');

$del = httpJson('DELETE', "{$base}/api/recipes/" . rawurlencode($slug), null, [
    'X-Edit-Token: ' . $token,
]);
if ($del['status'] !== 200 || empty($del['body']['data']['deleted'])) {
    fail('silme başarısız: ' . $del['raw']);
}
ok('DELETE 200');

$checks = [
    'recipes' => "SELECT COUNT(*) FROM recipes WHERE id = {$recipeId}",
    'ingredients' => "SELECT COUNT(*) FROM ingredients WHERE recipe_id = {$recipeId}",
    'steps' => "SELECT COUNT(*) FROM steps WHERE recipe_id = {$recipeId}",
    'ratings' => "SELECT COUNT(*) FROM ratings WHERE recipe_id = {$recipeId}",
    'comments' => "SELECT COUNT(*) FROM comments WHERE recipe_id = {$recipeId}",
    'reports_recipe' => "SELECT COUNT(*) FROM reports WHERE target_type = 'recipe' AND target_id = {$recipeId}",
    'reports_comment' => "SELECT COUNT(*) FROM reports WHERE target_type = 'comment' AND target_id = {$commentId}",
];
foreach ($checks as $label => $sql) {
    $count = (int) $mysqli->query($sql)->fetch_row()[0];
    if ($count !== 0) {
        fail("{$label} hâlâ {$count} satır");
    }
    ok("{$label} = 0");
}

if (is_file($coverAbs)) {
    fail("kapak dosyası silinmedi: {$coverAbs}");
}
ok('kapak dosyası silindi');
if ($thumbFound && is_file($thumbFound)) {
    fail("thumb silinmedi: {$thumbFound}");
}
if ($thumbFound) {
    ok('thumb silindi');
}

$mysqli->close();
fwrite(STDOUT, "PASS: silme testi tamam\n");
exit(0);
