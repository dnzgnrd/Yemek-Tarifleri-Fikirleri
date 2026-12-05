<?php

declare(strict_types=1);

namespace App\Services;

final class HoneypotException extends \RuntimeException
{
    public function __construct()
    {
        parent::__construct('Geçersiz istek');
    }
}
