import {
  apiGet,
  createRecipe,
  deleteRecipe,
  updateRecipe,
  verifyEditToken,
} from '@/lib/api'
import { createComment, getComments } from '@/lib/comments'
import { getMyRating, rateRecipe } from '@/lib/ratings'
import type { Category, Recipe, RecipeSummary, SuggestItem } from '@/types'

export {
  createRecipe,
  createComment,
  deleteRecipe,
  getComments,
  getMyRating,
  rateRecipe,
  updateRecipe,
  verifyEditToken,
}
export type { CreateRecipeResult, CreateRecipeUploadOptions } from '@/lib/api'
export type { CreateCommentInput } from '@/lib/comments'

export type RecipeSort = 'newest' | 'popular' | 'rating'

export interface RecipeListParams {
  q?: string
  category?: string
  sort?: RecipeSort
  page?: number
}

export interface RecipeListResponse {
  items: RecipeSummary[]
  page: number
  perPage: number
  total: number
  totalPages: number
}

export interface CategoryListResponse {
  items: Category[]
}

export function fetchCategories(): Promise<CategoryListResponse> {
  return apiGet<CategoryListResponse>('/api/categories')
}

export function fetchRecipes(params: RecipeListParams = {}): Promise<RecipeListResponse> {
  const search = new URLSearchParams()
  if (params.q?.trim()) search.set('q', params.q.trim())
  if (params.category) search.set('category', params.category)
  if (params.sort) search.set('sort', params.sort)
  if (params.page && params.page > 1) search.set('page', String(params.page))

  const qs = search.toString()
  return apiGet<RecipeListResponse>(`/api/recipes${qs ? `?${qs}` : ''}`)
}

export function fetchRecipeBySlug(slug: string): Promise<Recipe> {
  return apiGet<Recipe>(`/api/recipes/${encodeURIComponent(slug)}`)
}

export async function getSuggestions(
  q: string,
  signal?: AbortSignal,
): Promise<SuggestItem[]> {
  const search = new URLSearchParams()
  search.set('q', q)
  search.set('limit', '6')
  const data = await apiGet<{ items: SuggestItem[] }>(
    `/api/recipes/suggest?${search.toString()}`,
    { signal },
  )
  return data.items ?? []
}
