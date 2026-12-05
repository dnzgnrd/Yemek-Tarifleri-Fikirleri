<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Log;
use App\Response;
use App\Services\CommentService;
use App\Services\HoneypotException;
use App\Services\NotFoundException;
use App\Services\RateLimitException;
use App\Services\ValidationException;
use App\Support\Input;
use App\Support\JsonBody;

final class CommentController
{
    public function __construct(
        private readonly CommentService $comments = new CommentService(),
    ) {
    }

    /**
     * @param array<string, string> $params
     */
    public function index(array $params): void
    {
        $slug = trim($params['slug'] ?? '');
        try {
            $page = max(1, Input::queryInt('page', 1));
            $perPage = Input::queryInt('per_page', 20);
            if ($perPage < 1) {
                $perPage = 20;
            }
            $perPage = min(50, $perPage);

            Response::json($this->comments->list($slug, $page, $perPage));
        } catch (ValidationException $e) {
            Response::fail($e->errors(), 422);
        } catch (NotFoundException $e) {
            Response::error($e->getMessage(), 404);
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
    public function store(array $params): void
    {
        $slug = trim($params['slug'] ?? '');

        try {
            $created = $this->comments->create($slug, JsonBody::read());
            Response::json($created, 201);
        } catch (HoneypotException) {
            Response::fail('Geçersiz istek', 400);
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
}
