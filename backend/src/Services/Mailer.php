<?php

declare(strict_types=1);

namespace App\Services;

use App\Config;
use App\Log;

/**
 * Basit e-posta gönderici. Yerelde MAIL_DRIVER=log (error_log); üretimde mail().
 * Harici SMTP kütüphanesi yok — gerekirse sonra eklenir.
 */
final class Mailer
{
    public function send(string $to, string $subject, string $bodyText): bool
    {
        $driver = strtolower(trim(Config::get('MAIL_DRIVER', 'log') ?? 'log'));
        $from = trim(Config::get('MAIL_FROM', '') ?? '');
        $fromName = trim(Config::get('MAIL_FROM_NAME', 'Tarifler') ?? 'Tarifler');

        if ($from === '') {
            Log::error(new \RuntimeException('MAIL_FROM boş; e-posta gönderilmedi'), [
                'kind' => 'mail_config',
                'to' => $this->redactEmail($to),
            ]);

            return false;
        }

        if ($driver === 'log') {
            $line = sprintf(
                "[%s] to=%s subject=%s\n%s\n----\n",
                gmdate('c'),
                $to,
                $subject,
                $bodyText,
            );
            error_log('[tarifler-mail] ' . $to . ' ' . $subject);
            $dir = dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'storage'
                . DIRECTORY_SEPARATOR . 'logs';
            if (!is_dir($dir)) {
                @mkdir($dir, 0755, true);
            }
            $file = $dir . DIRECTORY_SEPARATOR . 'mail.log';
            @file_put_contents($file, $line, FILE_APPEND | LOCK_EX);

            return true;
        }

        $encodedName = $this->encodeHeader($fromName);
        $headers = [
            'MIME-Version: 1.0',
            'Content-Type: text/plain; charset=UTF-8',
            'Content-Transfer-Encoding: 8bit',
            'From: ' . $encodedName . ' <' . $from . '>',
            'Reply-To: ' . $from,
            'X-Mailer: Tarifler',
        ];

        $ok = @mail(
            $to,
            $this->encodeHeader($subject),
            $bodyText,
            implode("\r\n", $headers),
        );

        if (!$ok) {
            Log::error(new \RuntimeException('mail() başarısız'), [
                'kind' => 'mail_send',
                'to' => $this->redactEmail($to),
            ]);
        }

        return $ok;
    }

    private function encodeHeader(string $value): string
    {
        return '=?UTF-8?B?' . base64_encode($value) . '?=';
    }

    private function redactEmail(string $email): string
    {
        $pos = strpos($email, '@');
        if ($pos === false) {
            return '***';
        }

        return substr($email, 0, 1) . '***' . substr($email, $pos);
    }
}
