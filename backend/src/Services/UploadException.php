<?php

declare(strict_types=1);

namespace App\Services;

final class UploadException extends \RuntimeException
{
    public function __construct(
        string $message,
        private readonly int $status = 422,
        private readonly ?string $field = null,
    ) {
        parent::__construct($message);
    }

    public function status(): int
    {
        return $this->status;
    }

    public function field(): ?string
    {
        return $this->field;
    }
}
