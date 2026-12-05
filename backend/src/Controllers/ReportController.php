<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Log;
use App\Response;
use App\Services\HoneypotException;
use App\Services\NotFoundException;
use App\Services\RateLimitException;
use App\Services\ReportService;
use App\Services\ValidationException;
use App\Support\JsonBody;

final class ReportController
{
    public function __construct(
        private readonly ReportService $reports = new ReportService(),
    ) {
    }

    public function store(): void
    {
        try {
            $result = $this->reports->create(JsonBody::read());
            Response::json(['data' => $result, 'error' => null], 201);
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
