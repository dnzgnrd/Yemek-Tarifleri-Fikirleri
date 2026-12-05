<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Log;
use App\Response;
use App\Services\AuthService;
use App\Services\AuthSession;
use App\Services\ForbiddenException;
use App\Services\HoneypotException;
use App\Services\RateLimitException;
use App\Services\UnauthorizedException;
use App\Services\ValidationException;
use App\Support\JsonBody;

final class AuthController
{
    public function __construct(
        private readonly AuthService $auth = new AuthService(),
        private readonly AuthSession $session = new AuthSession(),
    ) {
    }

    public function register(): void
    {
        try {
            $result = $this->auth->register(JsonBody::read());
            Response::created([
                'user' => $result['user'],
                'csrf_token' => $result['csrf_token'],
            ]);
        } catch (HoneypotException) {
            Response::fail('Geçersiz istek', 400);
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

    public function login(): void
    {
        try {
            $result = $this->auth->login(JsonBody::read());
            Response::json([
                'data' => [
                    'user' => $result['user'],
                    'csrf_token' => $result['csrf_token'],
                ],
                'error' => null,
            ]);
        } catch (HoneypotException) {
            Response::fail('Geçersiz istek', 400);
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

    public function logout(): void
    {
        try {
            if ($this->session->userId() !== null) {
                $this->session->requireCsrf();
            }
            $this->auth->logout();
            Response::json(['data' => ['ok' => true], 'error' => null]);
        } catch (UnauthorizedException $e) {
            Response::fail($e->getMessage(), 401);
        } catch (ForbiddenException $e) {
            Response::fail($e->getMessage(), 403);
        } catch (\Throwable $e) {
            Response::serverError($e);
        }
    }

    public function me(): void
    {
        try {
            $me = $this->auth->me();
            Response::json(['data' => $me, 'error' => null]);
        } catch (\Throwable $e) {
            Response::serverError($e);
        }
    }
}
