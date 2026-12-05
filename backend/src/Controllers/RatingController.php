<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Log;
use App\Response;
use App\Services\NotFoundException;
use App\Services\RateLimitException;
use App\Services\RatingService;
use App\Services\ValidationException;
use App\Support\JsonBody;

final class RatingController
{
    public function __construct(
        private readonly RatingService $ratings = new RatingService(),
    ) {
    }

    /**
     * @param array<string, string> $params
     */
    public function store(array $params): void
    {
        $slug = trim($params['slug'] ?? '');
        $body = JsonBody::read();

        try {
            Response::json($this->ratings->rate($slug, $body['score'] ?? null));
        } catch (NotFoundException $e) {
            Response::error($e->getMessage(), 404);
        } catch (RateLimitException $e) {
            Response::fail($e->getMessage(), 429, $e->retryAfter());
        } catch (ValidationException $e) {
            Response::fail($e->errors(), 422);
        } catch (\TypeError $e) {
            Log::error($e, ['kind' => 'type_error']);
            Response::fail(['_form' => 'Geçersiz istek formatı.'], 422);
        } catch (\Throwable $e) {
            Response::serverError($e);
        }
    }

    /**
     * @param array<string, string> $params
     */
    public function me(array $params): void
    {
        $slug = trim($params['slug'] ?? '');

        try {
            Response::json($this->ratings->mine($slug));
        } catch (NotFoundException $e) {
            Response::error($e->getMessage(), 404);
        } catch (\Throwable $e) {
            Response::serverError($e);
        }
    }
}
