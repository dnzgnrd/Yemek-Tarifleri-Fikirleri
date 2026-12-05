<?php

declare(strict_types=1);

namespace App\Support;

use App\Response;

final class JsonBody
{
    /**
     * @return array<string, mixed>
     */
    public static function read(): array
    {
        $raw = file_get_contents('php://input');
        if ($raw === false || trim($raw) === '') {
            return [];
        }

        try {
            $decoded = json_decode($raw, true, 512, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            Response::fail('Geçersiz JSON gövdesi.', 400);
        }

        if (!is_array($decoded)) {
            Response::fail('JSON bir nesne olmalı.', 400);
        }

        /** @var array<string, mixed> $decoded */
        return $decoded;
    }
}
