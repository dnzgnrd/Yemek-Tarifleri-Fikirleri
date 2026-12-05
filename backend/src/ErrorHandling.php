<?php

declare(strict_types=1);

namespace App;

/**
 * Merkezi hata yakalama: tek JSON gövde, güvenlik + CORS başlıkları.
 */
final class ErrorHandling
{
    private static bool $registered = false;
    private static bool $handling = false;

    public static function register(): void
    {
        if (self::$registered) {
            return;
        }
        self::$registered = true;

        if (!ob_get_level()) {
            ob_start();
        }

        $env = strtolower(trim(Config::get('APP_ENV', 'local') ?? 'local'));
        if ($env !== 'local') {
            ini_set('display_errors', '0');
            ini_set('display_startup_errors', '0');
            ini_set('log_errors', '1');
        }

        // DocumentRoot (public/) dışında; web'den erişilemez
        $logDir = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'storage' . DIRECTORY_SEPARATOR . 'logs';
        if (!is_dir($logDir)) {
            @mkdir($logDir, 0755, true);
        }
        $logFile = $logDir . DIRECTORY_SEPARATOR . 'app.log';
        ini_set('log_errors', '1');
        ini_set('error_log', $logFile);

        set_exception_handler(static function (\Throwable $e): void {
            self::handleThrowable($e);
        });

        set_error_handler(static function (int $errno, string $errstr, string $errfile, int $errline): bool {
            // @ ile bastırılmış hatalar
            if ((error_reporting() & $errno) === 0) {
                return true;
            }

            $nonFatal = [
                E_NOTICE,
                E_USER_NOTICE,
                E_DEPRECATED,
                E_USER_DEPRECATED,
                E_STRICT,
                E_WARNING,
                E_USER_WARNING,
                E_CORE_WARNING,
                E_COMPILE_WARNING,
            ];

            if (in_array($errno, $nonFatal, true)) {
                Log::warning($errstr, [
                    'errno' => $errno,
                    'file' => basename($errfile) . ':' . $errline,
                ]);

                return true; // PHP'nin default handler'ına gitme; 500 üretme
            }

            throw new \ErrorException($errstr, 0, $errno, $errfile, $errline);
        });

        register_shutdown_function(static function (): void {
            $err = error_get_last();
            if ($err === null) {
                return;
            }
            $fatalTypes = [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR];
            if (!in_array($err['type'], $fatalTypes, true)) {
                return;
            }
            if (self::$handling) {
                return;
            }
            self::emitJson500(
                new \ErrorException($err['message'], 0, $err['type'], $err['file'], $err['line']),
            );
        });
    }

    public static function handleThrowable(\Throwable $e): void
    {
        if (self::$handling) {
            return;
        }
        self::$handling = true;

        Log::error($e);
        self::emitJson500($e);
    }

    private static function emitJson500(\Throwable $e): void
    {
        // Fatallerde PHP HTML basmış olabilir — tamponları temizle
        while (ob_get_level() > 0) {
            ob_end_clean();
        }
        if (function_exists('fastcgi_finish_request') === false) {
            // Çıktı tamponu yoksa bile display_errors HTML'ini kesmeye çalış
            @ini_set('display_errors', '0');
        }

        $error = 'Sunucu hatası.';
        if (Config::showDetailedErrors()) {
            $error = 'Sunucu hatası: ' . mb_substr($e->getMessage(), 0, 300, 'UTF-8');
        }
        $payload = json_encode(
            ['data' => null, 'error' => $error],
            JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES,
        );

        if (!headers_sent()) {
            Response::sendSecurityHeaders();
            Cors::applyHeadersOnly();
            header('X-Request-Id: ' . RequestContext::id());
            header('Content-Type: application/json; charset=utf-8');
            http_response_code(500);
            echo $payload;
            exit;
        }

        // Başlıklar gittiyse bile tek JSON gövdeyi yazmayı dene (HTML sızıntısını azalt)
        echo $payload;
        exit;
    }
}
