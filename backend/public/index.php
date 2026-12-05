<?php

declare(strict_types=1);

use App\Config;
use App\Controllers\AdminController;
use App\Controllers\AuthController;
use App\Controllers\CategoryController;
use App\Controllers\CommentController;
use App\Controllers\RatingController;
use App\Controllers\RecipeController;
use App\Controllers\ReportController;
use App\Cors;
use App\ErrorHandling;
use App\Log;
use App\RequestContext;
use App\Response;
use App\Router;

require dirname(__DIR__) . '/src/bootstrap.php';

ob_start();

try {
    Config::load(dirname(__DIR__) . '/.env');
    Config::assertProductionHardening();
} catch (\RuntimeException $e) {
    Response::sendSecurityHeaders();
    Cors::applyHeadersOnly();
    header('X-Request-Id: ' . RequestContext::id());
    Response::fail('Sunucu hatası.', 500);
}

ErrorHandling::register();
RequestContext::id(); // erken üret

Response::sendSecurityHeaders();
Cors::apply();

$router = new Router();
$categories = new CategoryController();
$recipes = new RecipeController();
$comments = new CommentController();
$ratings = new RatingController();
$reports = new ReportController();
$admin = new AdminController();
$auth = new AuthController();

$router->get('/api/health', static function (): void {
    Response::json([
        'status' => 'ok',
        'service' => 'tarifler-api',
        'time' => gmdate('c'),
    ]);
});

// Yalnızca local + test bayrağı: A4 tmp-upload-tests
$testRoutes = strtolower(trim(Config::get('TARIFLER_ENABLE_TEST_ROUTES', '0') ?? '0'));
$isLocal = strtolower(trim(Config::get('APP_ENV', 'local') ?? 'local')) === 'local';
if ($isLocal && in_array($testRoutes, ['1', 'true', 'yes', 'on'], true)) {
    $router->get('/api/_test/warning', static function (): void {
        // Açık E_USER_WARNING: loglanır, 500 olmaz, JSON 200 devam eder
        trigger_error('A4 test warning', E_USER_WARNING);
        Response::json(['data' => ['ok' => true], 'error' => null]);
    });
    $router->get('/api/_test/suppressed-notice', static function (): void {
        // @ bastırılmış + notice/deprecation: 500 yok, istek tamamlanır
        @trigger_error('A4 suppressed warning', E_USER_WARNING);
        trigger_error('A4 test notice', E_USER_NOTICE);
        trigger_error('A4 test deprecation', E_USER_DEPRECATED);
        Response::json(['data' => ['ok' => true, 'kind' => 'suppressed'], 'error' => null]);
    });
    $router->get('/api/_test/fatal', static function (): void {
        // Ciddi hata → error handler → ErrorException → JSON 500
        trigger_error('A4 fatal test', E_USER_ERROR);
    });
}

// Shutdown E_ERROR (yuvalanma) — ayrı dosya; testler yazar/siler


$router->post('/api/auth/register', static function () use ($auth): void {
    $auth->register();
});
$router->post('/api/auth/login', static function () use ($auth): void {
    $auth->login();
});
$router->post('/api/auth/logout', static function () use ($auth): void {
    $auth->logout();
});
$router->get('/api/auth/me', static function () use ($auth): void {
    $auth->me();
});
$router->post('/api/auth/delete-account', static function () use ($auth): void {
    $auth->deleteAccount();
});
$router->post('/api/auth/forgot-password', static function () use ($auth): void {
    $auth->forgotPassword();
});
$router->post('/api/auth/reset-password', static function () use ($auth): void {
    $auth->resetPassword();
});
$router->post('/api/auth/update-email', static function () use ($auth): void {
    $auth->updateEmail();
});

$router->get('/api/categories', static function () use ($categories): void {
    $categories->index();
});

$router->get('/api/me/recipes', static function () use ($recipes): void {
    $recipes->mine();
});

$router->get('/api/recipes', static function () use ($recipes): void {
    $recipes->index();
});

$router->get('/api/recipes/suggest', static function () use ($recipes): void {
    $recipes->suggest();
});

$router->post('/api/recipes', static function () use ($recipes): void {
    $recipes->store();
});

$router->get('/api/recipes/{slug}/comments', static function (array $params) use ($comments): void {
    $comments->index($params);
});

$router->post('/api/recipes/{slug}/comments', static function (array $params) use ($comments): void {
    $comments->store($params);
});

$router->post('/api/recipes/{slug}/rating', static function (array $params) use ($ratings): void {
    $ratings->store($params);
});

$router->get('/api/recipes/{slug}/rating/me', static function (array $params) use ($ratings): void {
    $ratings->me($params);
});

$router->post('/api/recipes/{slug}/edit', static function (array $params) use ($recipes): void {
    $recipes->edit($params);
});

$router->delete('/api/recipes/{slug}', static function (array $params) use ($recipes): void {
    $recipes->destroy($params);
});

$router->get('/api/recipes/{slug}', static function (array $params) use ($recipes): void {
    $recipes->show($params);
});

$router->post('/api/reports', static function () use ($reports): void {
    $reports->store();
});

$router->get('/api/admin/reports', static function () use ($admin): void {
    $admin->reports();
});

$router->post('/api/admin/recipes/{id}/hide', static function (array $params) use ($admin): void {
    $admin->hideRecipe($params);
});

$router->post('/api/admin/recipes/{id}/unhide', static function (array $params) use ($admin): void {
    $admin->unhideRecipe($params);
});

$router->delete('/api/admin/recipes/{id}', static function (array $params) use ($admin): void {
    $admin->deleteRecipe($params);
});

$router->post('/api/admin/comments/{id}/hide', static function (array $params) use ($admin): void {
    $admin->hideComment($params);
});

$router->post('/api/admin/comments/{id}/unhide', static function (array $params) use ($admin): void {
    $admin->unhideComment($params);
});

$router->delete('/api/admin/comments/{id}', static function (array $params) use ($admin): void {
    $admin->deleteComment($params);
});

$router->post('/api/admin/users/{id}/disable', static function (array $params) use ($admin): void {
    $admin->disableUser($params);
});

$uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$path = rawurldecode($uri);

if (str_starts_with($path, '/backend/public')) {
    $path = substr($path, strlen('/backend/public')) ?: '/';
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
try {
    $router->dispatch($method, $path);
} catch (\Throwable $e) {
    Log::error($e);
    ErrorHandling::handleThrowable($e);
}
