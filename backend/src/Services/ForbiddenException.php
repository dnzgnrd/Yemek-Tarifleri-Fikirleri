<?php

declare(strict_types=1);

namespace App\Services;

final class ForbiddenException extends \RuntimeException
{
    public function __construct()
    {
        parent::__construct('Bu işlem için yetkin yok veya tarif bulunamadı');
    }
}
