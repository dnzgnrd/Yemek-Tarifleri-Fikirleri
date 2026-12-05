<?php

declare(strict_types=1);

namespace App\Services;

final class UploadError
{
    public static function message(int $code): string
    {
        return match ($code) {
            UPLOAD_ERR_INI_SIZE => 'Dosya sunucu limitini aşıyor.',
            UPLOAD_ERR_FORM_SIZE => 'Dosya form limitini aşıyor.',
            UPLOAD_ERR_PARTIAL => 'Dosya yalnızca kısmen yüklendi.',
            UPLOAD_ERR_NO_FILE => 'Dosya seçilmedi.',
            UPLOAD_ERR_NO_TMP_DIR => 'Geçici klasör eksik; yükleme yapılamadı.',
            UPLOAD_ERR_CANT_WRITE => 'Dosya diske yazılamadı.',
            UPLOAD_ERR_EXTENSION => 'Bir PHP eklentisi yüklemeyi durdurdu.',
            default => 'Dosya yükleme hatası.',
        };
    }
}
