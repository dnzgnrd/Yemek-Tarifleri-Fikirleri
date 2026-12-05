<?php

declare(strict_types=1);

namespace App\Services;

use App\Repositories\RatingRepository;
use App\Repositories\RecipeRepository;
use App\Support\ClientHash;

final class RatingService
{
    public function __construct(
        private readonly RatingRepository $ratings = new RatingRepository(),
        private readonly RecipeRepository $recipes = new RecipeRepository(),
        private readonly RateLimiter $rateLimiter = new RateLimiter(),
    ) {
    }

    /**
     * @return array{avg_rating: float|null, rating_count: int, your_score: int}
     */
    public function rate(string $slug, mixed $scoreRaw): array
    {
        $recipeId = $this->recipes->findVisibleIdBySlug($slug);
        if ($recipeId === null) {
            throw new NotFoundException('Tarif bulunamadı.');
        }

        $voterHash = ClientHash::voterFromRequest();

        if (is_array($scoreRaw) || is_object($scoreRaw)) {
            throw new ValidationException(['score' => 'score parametresi metin (string) olmalı.']);
        }

        $score = filter_var($scoreRaw, FILTER_VALIDATE_INT);
        if ($score === false || $score < 1 || $score > 5) {
            throw new ValidationException(['score' => 'Puan 1-5 arasında bir tam sayı olmalı.']);
        }

        $this->rateLimiter->consume(
            'rating_create',
            ClientHash::fromRequest(),
            10,
            60,
            'Çok fazla puan denemesi. Lütfen bir süre sonra tekrar dene.',
        );

        return $this->ratings->upsertAndRefresh($recipeId, $voterHash, $score);
    }

    /**
     * @return array{your_score: int|null}
     */
    public function mine(string $slug): array
    {
        $recipeId = $this->recipes->findVisibleIdBySlug($slug);
        if ($recipeId === null) {
            throw new NotFoundException('Tarif bulunamadı.');
        }

        $score = $this->ratings->findScore($recipeId, ClientHash::voterFromRequest());

        return ['your_score' => $score];
    }
}
