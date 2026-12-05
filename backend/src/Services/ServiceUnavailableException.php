<?php

declare(strict_types=1);

namespace App\Services;

final class ServiceUnavailableException extends \RuntimeException
{
    public function __construct(
        private readonly int $retryAfter,
        string $message = 'Şu an yeni tarif alınamıyor, daha sonra tekrar dene.',
    ) {
        parent::__construct($message);
    }

    public function retryAfter(): int
    {
        return $this->retryAfter;
    }
}
