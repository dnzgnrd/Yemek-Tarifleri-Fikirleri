<?php

declare(strict_types=1);

function makeIcon(int $size, string $path): void
{
    $im = imagecreatetruecolor($size, $size);
    imagealphablending($im, true);
    imagesavealpha($im, true);
    $cream = imagecolorallocate($im, 255, 244, 236);
    $tomato = imagecolorallocate($im, 214, 56, 90);
    $ink = imagecolorallocate($im, 74, 42, 47);
    $paper = imagecolorallocate($im, 255, 255, 255);
    $butter = imagecolorallocate($im, 255, 233, 163);
    imagefilledrectangle($im, 0, 0, $size - 1, $size - 1, $cream);
    $cx = (int) ($size / 2);
    $cy = (int) ($size / 2);
    $r = (int) ($size * 0.38);
    imagefilledellipse($im, $cx, $cy, $r * 2, $r * 2, $tomato);
    $hole = (int) ($size * 0.14);
    imagefilledellipse($im, $cx, $cy, $hole * 2, $hole * 2, $cream);
    $sr = max(2, (int) ($size * 0.035));
    imagefilledellipse($im, (int) ($cx - $r * 0.45), (int) ($cy - $r * 0.35), $sr * 2, $sr * 2, $butter);
    imagefilledellipse($im, (int) ($cx + $r * 0.4), (int) ($cy - $r * 0.25), $sr * 2, $sr * 2, $paper);
    imagefilledellipse($im, (int) ($cx + $r * 0.15), (int) ($cy + $r * 0.45), $sr * 2, $sr * 2, $ink);
    imagepng($im, $path);
    imagedestroy($im);
}

$base = dirname(__DIR__) . '/public/icons';
if (!is_dir($base)) {
    mkdir($base, 0755, true);
}
makeIcon(192, $base . '/icon-192.png');
makeIcon(512, $base . '/icon-512.png');
echo "ok\n";
