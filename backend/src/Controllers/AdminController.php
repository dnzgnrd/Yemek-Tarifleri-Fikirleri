<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Log;
use App\Response;
use App\Services\AdminService;
use App\Services\DisableUserService;
use App\Services\ForbiddenException;
use App\Services\NotFoundException;
use App\Services\RateLimitException;
use App\Services\ValidationException;
use App\Support\Input;

final class AdminController
{
    public function __construct(
        private readonly AdminService $admin = new AdminService(),
        private readonly DisableUserService $disableUser = new DisableUserService(),
    ) {
    }

    public function reports(): void
    {
        try {
            $page = max(1, Input::queryInt('page', 1));
            $perPage = Input::queryInt('per_page', 20);
            if ($perPage < 1) {
                $perPage = 20;
            }
            $perPage = min(50, $perPage);
            $filter = Input::queryString('filter', '');
            $filterArg = $filter === '' ? null : $filter;

            Response::json($this->admin->listReports($page, $perPage, $filterArg));
        } catch (ValidationException $e) {
            Response::fail($e->errors(), 422);
        } catch (ForbiddenException $e) {
            Response::error($e->getMessage(), 403);
        } catch (RateLimitException $e) {
            Response::fail($e->getMessage(), 429, $e->retryAfter());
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
    public function hideRecipe(array $params): void
    {
        $this->runRecipeAction($params, fn (int $id) => $this->admin->hideRecipe($id), ['ok' => true]);
    }

    /**
     * @param array<string, string> $params
     */
    public function unhideRecipe(array $params): void
    {
        $this->runRecipeAction($params, fn (int $id) => $this->admin->unhideRecipe($id), ['ok' => true]);
    }

    /**
     * @param array<string, string> $params
     */
    public function deleteRecipe(array $params): void
    {
        $this->runRecipeAction($params, fn (int $id) => $this->admin->deleteRecipe($id), null, true);
    }

    /**
     * @param array<string, string> $params
     */
    public function hideComment(array $params): void
    {
        $this->runCommentAction($params, fn (int $id) => $this->admin->hideComment($id), ['ok' => true]);
    }

    /**
     * @param array<string, string> $params
     */
    public function unhideComment(array $params): void
    {
        $this->runCommentAction($params, fn (int $id) => $this->admin->unhideComment($id), ['ok' => true]);
    }

    /**
     * @param array<string, string> $params
     */
    public function deleteComment(array $params): void
    {
        $this->runCommentAction($params, fn (int $id) => $this->admin->deleteComment($id), null, true);
    }

    /**
     * @param array<string, string> $params
     */
    public function disableUser(array $params): void
    {
        $id = filter_var($params['id'] ?? '', FILTER_VALIDATE_INT);
        if ($id === false || $id < 1) {
            Response::error('Geçersiz kullanıcı.', 400);
        }

        try {
            $result = $this->disableUser->disableById((int) $id, true);
            Response::json(['data' => $result, 'error' => null]);
        } catch (ForbiddenException $e) {
            Response::error($e->getMessage(), 403);
        } catch (NotFoundException $e) {
            Response::error($e->getMessage(), 404);
        } catch (ValidationException $e) {
            Response::fail($e->errors(), 422);
        } catch (RateLimitException $e) {
            Response::fail($e->getMessage(), 429, $e->retryAfter());
        } catch (\Throwable $e) {
            Response::serverError($e);
        }
    }

    /**
     * @param array<string, string> $params
     * @param callable(int): void $action
     * @param array<string, mixed>|null $body
     */
    private function runRecipeAction(array $params, callable $action, ?array $body, bool $noContent = false): void
    {
        $id = filter_var($params['id'] ?? '', FILTER_VALIDATE_INT);
        if ($id === false || $id < 1) {
            Response::error('Geçersiz tarif.', 400);
        }

        try {
            $action((int) $id);
            if ($noContent) {
                Response::json(['data' => ['deleted' => true], 'error' => null]);
            } else {
                Response::json(['data' => $body, 'error' => null]);
            }
        } catch (ForbiddenException $e) {
            Response::error($e->getMessage(), 403);
        } catch (NotFoundException $e) {
            Response::error($e->getMessage(), 404);
        } catch (RateLimitException $e) {
            Response::fail($e->getMessage(), 429, $e->retryAfter());
        } catch (\Throwable $e) {
            Response::serverError($e);
        }
    }

    /**
     * @param array<string, string> $params
     * @param callable(int): void $action
     * @param array<string, mixed>|null $body
     */
    private function runCommentAction(array $params, callable $action, ?array $body, bool $noContent = false): void
    {
        $id = filter_var($params['id'] ?? '', FILTER_VALIDATE_INT);
        if ($id === false || $id < 1) {
            Response::error('Geçersiz yorum.', 400);
        }

        try {
            $action((int) $id);
            if ($noContent) {
                Response::json(['data' => ['deleted' => true], 'error' => null]);
            } else {
                Response::json(['data' => $body, 'error' => null]);
            }
        } catch (ForbiddenException $e) {
            Response::error($e->getMessage(), 403);
        } catch (NotFoundException $e) {
            Response::error($e->getMessage(), 404);
        } catch (RateLimitException $e) {
            Response::fail($e->getMessage(), 429, $e->retryAfter());
        } catch (\Throwable $e) {
            Response::serverError($e);
        }
    }
}
