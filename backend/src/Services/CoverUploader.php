<?php

declare(strict_types=1);

namespace App\Services;

use App\Config;
use App\Support\UploadPath;

final class CoverUploader
{
    private const ALLOWED = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
    ];

    private const MAX_EDGE = 1600;
    private const THUMB_EDGE = 640;
    private const THUMB_QUALITY = 80;

    /**
     * @param array{name?: string, type?: string, tmp_name?: string, error?: int, size?: int} $file
     * @return array{relativePath: string, absolutePath: string, thumbRelativePath: string, thumbAbsolutePath: string}
     */
    public function store(array $file): array
    {
        $error = (int) ($file['error'] ?? UPLOAD_ERR_NO_FILE);
        if ($error !== UPLOAD_ERR_OK) {
            throw new UploadException(UploadError::message($error), 422, 'cover');
        }

        $tmp = (string) ($file['tmp_name'] ?? '');
        if ($tmp === '' || !is_uploaded_file($tmp)) {
            throw new UploadException('Kapak görseli geçersiz.', 422, 'cover');
        }

        $max = (int) (Config::get('IMAGE_MAX_BYTES', '5242880') ?? '5242880');
        $size = (int) ($file['size'] ?? 0);
        if ($size <= 0 || $size > $max) {
            throw new UploadException('Kapak görseli en fazla 5 MB olabilir.', 422, 'cover');
        }

        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $mime = $finfo->file($tmp) ?: '';
        if (!isset(self::ALLOWED[$mime])) {
            throw new UploadException('Kapak yalnızca jpeg, png veya webp olabilir.', 422, 'cover');
        }

        $image = match ($mime) {
            'image/jpeg' => @imagecreatefromjpeg($tmp),
            'image/png' => @imagecreatefrompng($tmp),
            'image/webp' => function_exists('imagecreatefromwebp') ? @imagecreatefromwebp($tmp) : false,
            default => false,
        };

        if ($image === false) {
            throw new UploadException('Kapak görseli okunamadı veya bozuk.', 422, 'cover');
        }

        $width = imagesx($image);
        $height = imagesy($image);
        if ($width < 1 || $height < 1) {
            imagedestroy($image);
            throw new UploadException('Kapak görseli geçersiz boyutlara sahip.', 422, 'cover');
        }

        $scale = 1.0;
        $longest = max($width, $height);
        if ($longest > self::MAX_EDGE) {
            $scale = self::MAX_EDGE / $longest;
        }

        $newW = max(1, (int) round($width * $scale));
        $newH = max(1, (int) round($height * $scale));

        $canvas = imagecreatetruecolor($newW, $newH);
        if ($canvas === false) {
            imagedestroy($image);
            throw new UploadException('Kapak işlenemedi.', 500, 'cover');
        }

        if ($mime === 'image/png' || $mime === 'image/webp') {
            imagealphablending($canvas, false);
            imagesavealpha($canvas, true);
            $transparent = imagecolorallocatealpha($canvas, 0, 0, 0, 127);
            if ($transparent !== false) {
                imagefilledrectangle($canvas, 0, 0, $newW, $newH, $transparent);
            }
        }

        imagecopyresampled($canvas, $image, 0, 0, 0, 0, $newW, $newH, $width, $height);
        imagedestroy($image);

        $dir = $this->coversDir();
        if (!is_dir($dir) && !mkdir($dir, 0755, true) && !is_dir($dir)) {
            imagedestroy($canvas);
            throw new UploadException('Yükleme klasörü oluşturulamadı.', 500, 'cover');
        }

        $stem = bin2hex(random_bytes(16));
        // Yeniden kodlama: EXIF silinir; çıktı jpeg (küçük ve yaygın)
        $name = $stem . '.jpg';
        $absolute = $dir . DIRECTORY_SEPARATOR . $name;
        $ok = imagejpeg($canvas, $absolute, 85);

        if (!$ok || !is_file($absolute)) {
            imagedestroy($canvas);
            throw new UploadException('Kapak kaydedilemedi.', 500, 'cover');
        }

        try {
            $thumb = $this->writeThumbFromImage($canvas, $stem);
        } catch (\Throwable $e) {
            imagedestroy($canvas);
            @unlink($absolute);
            if ($e instanceof UploadException) {
                throw $e;
            }
            throw new UploadException('Kapak küçük sürümü kaydedilemedi.', 500, 'cover');
        }

        imagedestroy($canvas);

        return [
            'relativePath' => 'covers/' . $name,
            'absolutePath' => $absolute,
            'thumbRelativePath' => $thumb['relativePath'],
            'thumbAbsolutePath' => $thumb['absolutePath'],
        ];
    }

    /**
     * Mevcut kapak dosyasından küçük sürüm üretir (CLI / geri doldurma).
     * Zaten varsa dokunmaz. Dönüş: üretilen göreli yol veya null (atlandı / hata).
     */
    public function makeThumbForExistingCover(string $coverRelative): ?string
    {
        $existing = self::findThumbRelative($coverRelative);
        if ($existing !== null) {
            return null;
        }

        $safe = UploadPath::resolveInsideUploads($coverRelative);
        if ($safe === null || !is_file($safe)) {
            return null;
        }

        $stem = pathinfo($safe, PATHINFO_FILENAME);
        if ($stem === '' || $stem === '.' || $stem === '..') {
            return null;
        }

        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $mime = $finfo->file($safe) ?: '';
        $image = match ($mime) {
            'image/jpeg' => @imagecreatefromjpeg($safe),
            'image/png' => @imagecreatefrompng($safe),
            'image/webp' => function_exists('imagecreatefromwebp') ? @imagecreatefromwebp($safe) : false,
            default => false,
        };

        if ($image === false) {
            return null;
        }

        try {
            $thumb = $this->writeThumbFromImage($image, $stem);
        } catch (\Throwable) {
            imagedestroy($image);
            return null;
        }

        imagedestroy($image);

        return $thumb['relativePath'];
    }

    /**
     * @return list<string>
     */
    public static function thumbCandidates(string $coverRelative): array
    {
        $normalized = ltrim(str_replace('\\', '/', $coverRelative), '/');
        $base = pathinfo(basename($normalized), PATHINFO_FILENAME);
        if ($base === '' || $base === '.' || $base === '..' || str_contains($base, '/')) {
            return [];
        }

        return [
            'covers/thumbs/' . $base . '.webp',
            'covers/thumbs/' . $base . '.jpg',
        ];
    }

    public static function findThumbRelative(string $coverRelative): ?string
    {
        foreach (self::thumbCandidates($coverRelative) as $rel) {
            if (is_file(UploadPath::absolute($rel))) {
                return $rel;
            }
        }

        return null;
    }

    public static function deleteThumbsForCover(?string $coverRelative): void
    {
        if ($coverRelative === null || $coverRelative === '') {
            return;
        }

        foreach (self::thumbCandidates($coverRelative) as $rel) {
            if (is_file(UploadPath::absolute($rel))) {
                UploadPath::deleteIfExists($rel);
            }
        }
    }

    /**
     * @param \GdImage $source
     * @return array{relativePath: string, absolutePath: string}
     */
    private function writeThumbFromImage(\GdImage $source, string $stem): array
    {
        $width = imagesx($source);
        $height = imagesy($source);
        if ($width < 1 || $height < 1) {
            throw new UploadException('Kapak küçük sürümü geçersiz boyutlara sahip.', 500, 'cover');
        }

        $scale = 1.0;
        $longest = max($width, $height);
        if ($longest > self::THUMB_EDGE) {
            $scale = self::THUMB_EDGE / $longest;
        }

        $newW = max(1, (int) round($width * $scale));
        $newH = max(1, (int) round($height * $scale));

        $thumb = imagecreatetruecolor($newW, $newH);
        if ($thumb === false) {
            throw new UploadException('Kapak küçük sürümü işlenemedi.', 500, 'cover');
        }

        imagealphablending($thumb, false);
        imagesavealpha($thumb, true);
        $transparent = imagecolorallocatealpha($thumb, 0, 0, 0, 127);
        if ($transparent !== false) {
            imagefilledrectangle($thumb, 0, 0, $newW, $newH, $transparent);
        }

        imagecopyresampled($thumb, $source, 0, 0, 0, 0, $newW, $newH, $width, $height);

        $dir = $this->thumbsDir();
        if (!is_dir($dir) && !mkdir($dir, 0755, true) && !is_dir($dir)) {
            imagedestroy($thumb);
            throw new UploadException('Küçük kapak klasörü oluşturulamadı.', 500, 'cover');
        }

        $useWebp = function_exists('imagewebp');
        $ext = $useWebp ? 'webp' : 'jpg';
        $name = $stem . '.' . $ext;
        $absolute = $dir . DIRECTORY_SEPARATOR . $name;

        $ok = $useWebp
            ? imagewebp($thumb, $absolute, self::THUMB_QUALITY)
            : imagejpeg($thumb, $absolute, self::THUMB_QUALITY);
        imagedestroy($thumb);

        if (!$ok || !is_file($absolute)) {
            if (is_file($absolute)) {
                @unlink($absolute);
            }
            throw new UploadException('Kapak küçük sürümü kaydedilemedi.', 500, 'cover');
        }

        return [
            'relativePath' => 'covers/thumbs/' . $name,
            'absolutePath' => $absolute,
        ];
    }

    private function coversDir(): string
    {
        return dirname(__DIR__, 2) . '/public/uploads/covers';
    }

    private function thumbsDir(): string
    {
        return $this->coversDir() . '/thumbs';
    }
}
