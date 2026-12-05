import { apiGet, apiPostJson } from '@/lib/api'
import type { MyRating, RatingResult } from '@/types'

interface BackendRatingResult {
  avg_rating: number | null
  rating_count: number
  your_score: number
}

interface BackendMyRating {
  your_score: number | null
}

export function rateRecipe(slug: string, score: number): Promise<RatingResult> {
  return apiPostJson<BackendRatingResult>(
    `/api/recipes/${encodeURIComponent(slug)}/rating`,
    { score },
  ).then((data) => ({
    avgRating: data.avg_rating,
    ratingCount: data.rating_count,
    yourScore: data.your_score,
  }))
}

export function getMyRating(slug: string): Promise<MyRating> {
  return apiGet<BackendMyRating>(
    `/api/recipes/${encodeURIComponent(slug)}/rating/me`,
  ).then((data) => ({
    yourScore: data.your_score,
  }))
}
