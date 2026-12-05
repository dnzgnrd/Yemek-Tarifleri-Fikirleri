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
     * @param int $rotateDegrees Saat yönünde 0|90|180|270 (EXIF’ten sonra)
     * @return array{relativePath: string, absolutePath: string, thumbRelativePath: string, thumbAbsolutePath: string}
     */
    public function store(array $file, int $rotateDegrees = 0): array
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

        // JPEG: EXIF Orientation'ı yeniden kodlamadan ÖNCE uygula (yoksa telefon fotoğrafları yan/ters kalır)
        if ($mime === 'image/jpeg') {
            $orientation = self::readJpegOrientation($tmp);
            if ($orientation !== 1) {
                $image = self::applyOrientation($image, $orientation);
            }
        }

        if ($rotateDegrees !== 0) {
            $image = self::rotateClockwise($image, $rotateDegrees);
        }

        return $this->encodeAndStore($image, $mime === 'image/png' || $mime === 'image/webp');
    }

    /**
     * Mevcut kapak dosyasını saat yönünde döndürüp yeni ada kaydeder (cache-bust).
     * Thumb da yeni dosyadan üretilir.
     *
     * @return array{relativePath: string, absolutePath: string, thumbRelativePath: string, thumbAbsolutePath: string}
     */
    public function rotateExisting(string $coverRelative, int $rotateDegrees): array
    {
        if ($rotateDegrees === 0) {
            throw new UploadException('Döndürme açısı gerekli.', 422, 'cover_rotate');
        }

        $safe = UploadPath::resolveInsideUploads($coverRelative);
        if ($safe === null || !is_file($safe)) {
            throw new UploadException('Mevcut kapak bulunamadı.', 422, 'cover');
        }

        // Temp kopya: Windows’ta GD kaynak dosyayı kilitleyebilir; sonra eski dosya silinemesin
        $tmpCopy = tempnam(sys_get_temp_dir(), 'cvr');
        if ($tmpCopy === false || !@copy($safe, $tmpCopy)) {
            if (is_string($tmpCopy) && is_file($tmpCopy)) {
                @unlink($tmpCopy);
            }
            throw new UploadException('Mevcut kapak kopyalanamadı.', 500, 'cover');
        }

        try {
            $finfo = new \finfo(FILEINFO_MIME_TYPE);
            $mime = $finfo->file($tmpCopy) ?: '';
            $image = match ($mime) {
                'image/jpeg' => @imagecreatefromjpeg($tmpCopy),
                'image/png' => @imagecreatefrompng($tmpCopy),
                'image/webp' => function_exists('imagecreatefromwebp') ? @imagecreatefromwebp($tmpCopy) : false,
                default => false,
            };

            if ($image === false) {
                throw new UploadException('Mevcut kapak okunamadı.', 422, 'cover');
            }

            $image = self::rotateClockwise($image, $rotateDegrees);

            return $this->encodeAndStore($image, false);
        } finally {
            @unlink($tmpCopy);
        }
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
     * Saat yönünde 90/180/270. GD imagerotate CCW olduğu için negatif açı.
     */
    public static function rotateClockwise(\GdImage $image, int $degrees): \GdImage
    {
        if ($degrees === 0) {
            return $image;
        }
        if (!in_array($degrees, [90, 180, 270], true)) {
            return $image;
        }

        return self::rotateReplace($image, (float) (-$degrees));
    }

    /**
     * Yeniden boyutlandırıp jpeg + thumb yazar (yeni rastgele ad = cache-bust).
     *
     * @return array{relativePath: string, absolutePath: string, thumbRelativePath: string, thumbAbsolutePath: string}
     */
    private function encodeAndStore(\GdImage $image, bool $preserveAlpha): array
    {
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

        if ($preserveAlpha) {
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
     * JPEG dosyasından EXIF Orientation (1–8). exif yoksa veya okunamazsa 1.
     */
    public static function readJpegOrientation(string $path): int
    {
        if (!function_exists('exif_read_data')) {
            return 1;
        }

        $exif = @exif_read_data($path);
        if (!is_array($exif)) {
            return 1;
        }

        $raw = $exif['Orientation'] ?? null;
        if ($raw === null && isset($exif['IFD0']) && is_array($exif['IFD0'])) {
            $raw = $exif['IFD0']['Orientation'] ?? null;
        }

        $orientation = (int) $raw;
        if ($orientation < 1 || $orientation > 8) {
            return 1;
        }

        return $orientation;
    }

    /**
     * EXIF Orientation 1–8 → GD flip/rotate. Yeni kaynak dönerse eskisini yok eder.
     * Yalnızca transform; 1 veya bilinmeyen → aynı örnek.
     */
    public static function applyOrientation(\GdImage $image, int $orientation): \GdImage
    {
        return match ($orientation) {
            2 => self::flipInPlace($image, IMG_FLIP_HORIZONTAL),
            3 => self::rotateReplace($image, 180),
            4 => self::flipInPlace($image, IMG_FLIP_VERTICAL),
            5 => self::rotateReplace(self::flipInPlace($image, IMG_FLIP_VERTICAL), -90),
            6 => self::rotateReplace($image, -90),
            7 => self::rotateReplace(self::flipInPlace($image, IMG_FLIP_HORIZONTAL), -90),
            8 => self::rotateReplace($image, 90),
            default => $image,
        };
    }

    private static function flipInPlace(\GdImage $image, int $mode): \GdImage
    {
        imageflip($image, $mode);

        return $image;
    }

    private static function rotateReplace(\GdImage $image, float $degrees): \GdImage
    {
        $rotated = imagerotate($image, $degrees, 0);
        if (!$rotated instanceof \GdImage) {
            return $image;
        }
        imagedestroy($image);

        return $rotated;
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
