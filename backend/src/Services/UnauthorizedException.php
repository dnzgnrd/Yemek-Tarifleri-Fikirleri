<?php

declare(strict_types=1);

namespace App\Services;

final class UnauthorizedException extends \RuntimeException
{
    public function __construct(string $message = 'Giriş yapman gerekiyor.')
    {
        parent::__construct($message);
    }
}
