<?php

declare(strict_types=1);

namespace App\Services;

use App\Config;

final class VideoUploader
{
    private const ALLOWED = [
        'video/mp4' => 'mp4',
        'video/webm' => 'webm',
    ];

    /**
     * Dosyayı belleğe okumadan taşır.
     *
     * @param array{name?: string, type?: string, tmp_name?: string, error?: int, size?: int} $file
     * @return array{relativePath: string, absolutePath: string}
     */
    public function store(array $file): array
    {
        $error = (int) ($file['error'] ?? UPLOAD_ERR_NO_FILE);
        if ($error === UPLOAD_ERR_NO_FILE) {
            throw new UploadException('Video dosyası bulunamadı.', 422, 'video');
        }
        if ($error !== UPLOAD_ERR_OK) {
            throw new UploadException(UploadError::message($error), 422, 'video');
        }

        $tmp = (string) ($file['tmp_name'] ?? '');
        if ($tmp === '' || !is_uploaded_file($tmp)) {
            throw new UploadException('Video geçersiz.', 422, 'video');
        }

        $max = (int) (Config::get('VIDEO_MAX_BYTES', '104857600') ?? '104857600');
        $size = (int) ($file['size'] ?? 0);
        if ($size <= 0 || $size > $max) {
            throw new UploadException('Video en fazla 100 MB olabilir.', 422, 'video');
        }

        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $mime = $finfo->file($tmp) ?: '';
        if (!isset(self::ALLOWED[$mime])) {
            throw new UploadException('Video yalnızca mp4 veya webm olabilir.', 422, 'video');
        }

        $ext = self::ALLOWED[$mime];
        $dir = $this->videosDir();
        if (!is_dir($dir) && !mkdir($dir, 0755, true) && !is_dir($dir)) {
            throw new UploadException('Yükleme klasörü oluşturulamadı.', 500, 'video');
        }

        $name = bin2hex(random_bytes(16)) . '.' . $ext;
        $absolute = $dir . DIRECTORY_SEPARATOR . $name;

        if (!move_uploaded_file($tmp, $absolute)) {
            throw new UploadException('Video kaydedilemedi.', 500, 'video');
        }

        return [
            'relativePath' => 'videos/' . $name,
            'absolutePath' => $absolute,
        ];
    }

    private function videosDir(): string
    {
        return dirname(__DIR__, 2) . '/public/uploads/videos';
    }
}
