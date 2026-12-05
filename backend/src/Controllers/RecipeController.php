<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Log;
use App\Repositories\RecipeRepository;
use App\Response;
use App\Services\AuthSession;
use App\Services\ClaimRecipeService;
use App\Services\CreateRecipeService;
use App\Services\DeleteRecipeService;
use App\Services\ForbiddenException;
use App\Services\HoneypotException;
use App\Services\PayloadTooLargeException;
use App\Services\RateLimitException;
use App\Services\RateLimiter;
use App\Services\ServiceUnavailableException;
use App\Services\UnauthorizedException;
use App\Services\UpdateRecipeService;
use App\Services\UploadException;
use App\Services\ValidationException;
use App\Services\VerifyEditTokenService;
use App\Support\ClientHash;
use App\Support\Input;
use App\Support\JsonBody;

final class RecipeController
{
    public function __construct(
        private readonly RecipeRepository $recipes = new RecipeRepository(),
        private readonly CreateRecipeService $creator = new CreateRecipeService(),
        private readonly UpdateRecipeService $updater = new UpdateRecipeService(),
        private readonly DeleteRecipeService $deleter = new DeleteRecipeService(),
        private readonly VerifyEditTokenService $verifier = new VerifyEditTokenService(),
        private readonly ClaimRecipeService $claimer = new ClaimRecipeService(),
        private readonly AuthSession $session = new AuthSession(),
        private readonly RateLimiter $rateLimiter = new RateLimiter(),
    ) {
    }

    public function index(): void
    {
        try {
            $sort = Input::queryString('sort', 'newest');
            if (!in_array($sort, ['newest', 'popular', 'rating'], true)) {
                Response::error('Geçersiz sıralama. newest, popular veya rating kullanın.', 422);
            }

            $page = Input::queryInt('page', 1);
            if ($page < 1) {
                Response::error('Sayfa numarası 1 veya daha büyük olmalı.', 422);
            }

            // Dizi gelmesin diye string zorunlu
            $q = Input::queryString('q', '');
            $category = Input::queryString('category', '');

            $result = $this->recipes->list([
                'q' => $q,
                'category' => $category,
                'sort' => $sort,
                'page' => $page,
            ]);

            Response::json($result);
        } catch (ValidationException $e) {
            Response::fail($e->errors(), 422);
        } catch (\TypeError $e) {
            Log::error($e, ['kind' => 'type_error']);
            Response::fail(['_form' => 'Geçersiz istek formatı.'], 422);
        } catch (\Throwable $e) {
            Response::serverError($e);
        }
    }

    public function suggest(): void
    {
        try {
            $clientHash = ClientHash::fromRequest();
            $this->rateLimiter->consume('recipe_suggest', $clientHash, 120, 60);

            $q = trim(Input::queryString('q', ''));
            if (mb_strlen($q, 'UTF-8') > 50) {
                $q = mb_substr($q, 0, 50, 'UTF-8');
            }

            $limit = Input::queryInt('limit', 6);
            if ($limit < 1 || $limit > 8) {
                $limit = 6;
            }

            if ($q === '') {
                Response::json(['items' => []]);
            }

            Response::json(['items' => $this->recipes->suggest($q, $limit)]);
        } catch (ValidationException $e) {
            Response::fail($e->errors(), 422);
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
    public function show(array $params): void
    {
        try {
            $slug = trim($params['slug'] ?? '');
            if ($slug === '' || !preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/', $slug)) {
                Response::error('Tarif bulunamadı.', 404);
            }

            $recipe = $this->recipes->findVisibleDetailBySlug($slug);
            if ($recipe === null) {
                Response::error('Tarif bulunamadı.', 404);
            }

            $uid = $this->session->userId();
            $ownerId = isset($recipe['userId']) && is_int($recipe['userId'])
                ? $recipe['userId']
                : null;
            $recipe['isOwner'] = $uid !== null && $ownerId !== null && $uid === $ownerId;

            Response::json($recipe);
        } catch (\Throwable $e) {
            Response::serverError($e);
        }
    }

    public function mine(): void
    {
        try {
            $user = $this->session->requireUser();
            $page = Input::queryInt('page', 1);
            $result = $this->recipes->listByUserId($user['id'], $page);
            Response::json($result);
        } catch (UnauthorizedException $e) {
            Response::fail($e->getMessage(), 401);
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
    public function claim(array $params): void
    {
        $slug = trim($params['slug'] ?? '');
        try {
            $result = $this->claimer->handle($slug, JsonBody::read());
            Response::json(['data' => $result, 'error' => null]);
        } catch (UnauthorizedException $e) {
            Response::fail($e->getMessage(), 401);
        } catch (RateLimitException $e) {
            Response::fail($e->getMessage(), 429, $e->retryAfter());
        } catch (ForbiddenException $e) {
            Response::fail($e->getMessage(), 403);
        } catch (ValidationException $e) {
            Response::fail($e->errors(), 422);
        } catch (\TypeError $e) {
            Log::error($e, ['kind' => 'type_error']);
            Response::fail(['_form' => 'Geçersiz istek formatı.'], 422);
        } catch (\Throwable $e) {
            Response::serverError($e);
        }
    }

    public function store(): void
    {
        try {
            $result = $this->creator->handle();
            Response::created($result);
        } catch (UnauthorizedException $e) {
            Response::fail($e->getMessage(), 401);
        } catch (ForbiddenException $e) {
            Response::fail($e->getMessage(), 403);
        } catch (HoneypotException) {
            Response::fail('Geçersiz istek', 400);
        } catch (ServiceUnavailableException $e) {
            Response::fail($e->getMessage(), 503, $e->retryAfter());
        } catch (RateLimitException $e) {
            Response::fail($e->getMessage(), 429, $e->retryAfter());
        } catch (PayloadTooLargeException $e) {
            Response::fail($e->getMessage(), 413);
        } catch (ValidationException $e) {
            Response::fail($e->errors(), 422);
        } catch (UploadException $e) {
            $field = $e->field();
            if ($field !== null) {
                Response::fail([$field => $e->getMessage()], $e->status());
            }
            Response::fail($e->getMessage(), $e->status());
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
    public function verifyToken(array $params): void
    {
        $slug = trim($params['slug'] ?? '');
        try {
            $result = $this->verifier->handle($slug);
            Response::json(['data' => $result, 'error' => null]);
        } catch (RateLimitException $e) {
            Response::fail($e->getMessage(), 429, $e->retryAfter());
        } catch (ForbiddenException $e) {
            Response::fail($e->getMessage(), 403);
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
    public function edit(array $params): void
    {
        $slug = trim($params['slug'] ?? '');
        try {
            $recipe = $this->updater->handle($slug);
            Response::json($recipe);
        } catch (UnauthorizedException $e) {
            Response::fail($e->getMessage(), 401);
        } catch (ServiceUnavailableException $e) {
            Response::fail($e->getMessage(), 503, $e->retryAfter());
        } catch (RateLimitException $e) {
            Response::fail($e->getMessage(), 429, $e->retryAfter());
        } catch (ForbiddenException $e) {
            Response::fail($e->getMessage(), 403);
        } catch (HoneypotException) {
            Response::fail('Geçersiz istek', 400);
        } catch (PayloadTooLargeException $e) {
            Response::fail($e->getMessage(), 413);
        } catch (ValidationException $e) {
            Response::fail($e->errors(), 422);
        } catch (UploadException $e) {
            $field = $e->field();
            if ($field !== null) {
                Response::fail([$field => $e->getMessage()], $e->status());
            }
            Response::fail($e->getMessage(), $e->status());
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
    public function destroy(array $params): void
    {
        $slug = trim($params['slug'] ?? '');
        try {
            $this->deleter->handle($slug);
            Response::json(['data' => ['deleted' => true], 'error' => null]);
        } catch (UnauthorizedException $e) {
            Response::fail($e->getMessage(), 401);
        } catch (RateLimitException $e) {
            Response::fail($e->getMessage(), 429, $e->retryAfter());
        } catch (ForbiddenException $e) {
            Response::fail($e->getMessage(), 403);
        } catch (\TypeError $e) {
            Log::error($e, ['kind' => 'type_error']);
            Response::fail(['_form' => 'Geçersiz istek formatı.'], 422);
        } catch (\Throwable $e) {
            Response::serverError($e);
        }
    }
}
