export type Difficulty = 'easy' | 'medium' | 'hard'

export interface Category {
  id: number
  name: string
  slug: string
}

export interface Ingredient {
  id?: number
  name: string
  amount: string | null
  sortOrder: number
}

export interface Step {
  id?: number
  body: string
  sortOrder: number
}

export interface RecipeSummary {
  id: number
  userId?: number | null
  isLegacy?: boolean
  isOwner?: boolean
  title: string
  slug: string
  coverImageUrl: string | null
  /** Küçük kapak; yoksa coverImageUrl kullanılır */
  cover_thumb?: string | null
  categoryId: number | null
  categoryName?: string | null
  categorySlug?: string | null
  /** Liste cevabında varsa Video rozeti için */
  videoUrl?: string | null
  videoPath?: string | null
  prepTimeMinutes: number | null
  cookTimeMinutes: number | null
  servings: number | null
  difficulty: Difficulty | null
  averageRating: number | null
  ratingCount: number
  viewCount: number
  isHidden: boolean
  createdAt: string
  updatedAt: string
}

export interface SuggestItem {
  slug: string
  title: string
  cover_thumb: string | null
  has_video: boolean
  category: {
    name: string | null
    slug: string | null
  }
}

export interface Recipe extends RecipeSummary {
  description: string | null
  authorName: string | null
  videoUrl: string | null
  videoPath: string | null
  comment_count?: number
  ingredients: Ingredient[]
  steps: Step[]
}

export interface Comment {
  id: number
  parentId: number | null
  authorName: string
  body: string
  createdAt: string
  replies?: Comment[]
}

export interface CommentsPage {
  items: Comment[]
  page: number
  perPage: number
  total: number
  totalPages: number
}

export interface RatingResult {
  avgRating: number | null
  ratingCount: number
  yourScore: number
}

export interface MyRating {
  yourScore: number | null
}

export interface ApiError {
  error: string | Record<string, string>
}
