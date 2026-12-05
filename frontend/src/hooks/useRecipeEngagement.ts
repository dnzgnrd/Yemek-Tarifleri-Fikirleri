import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { createComment, getComments, type CreateCommentInput } from '@/lib/comments'
import { getMyRating, rateRecipe } from '@/lib/ratings'
import type { Recipe } from '@/types'

export function commentsQueryKey(slug: string) {
  return ['comments', slug] as const
}

export function myRatingQueryKey(slug: string) {
  return ['rating-me', slug] as const
}

export function useComments(slug: string) {
  return useInfiniteQuery({
    queryKey: commentsQueryKey(slug),
    queryFn: ({ pageParam }) => getComments(slug, { page: pageParam, perPage: 20 }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page < last.totalPages ? last.page + 1 : undefined,
    enabled: slug.length > 0,
  })
}

export function useMyRating(slug: string) {
  return useQuery({
    queryKey: myRatingQueryKey(slug),
    queryFn: () => getMyRating(slug),
    enabled: slug.length > 0,
  })
}

export function useRateRecipe(slug: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (score: number) => rateRecipe(slug, score),
    onSuccess: async (result) => {
      queryClient.setQueryData(myRatingQueryKey(slug), {
        yourScore: result.yourScore,
      })
      queryClient.setQueryData<Recipe>(['recipe', slug], (prev) => {
        if (!prev) return prev
        return {
          ...prev,
          averageRating: result.avgRating,
          ratingCount: result.ratingCount,
        }
      })
      await queryClient.invalidateQueries({ queryKey: ['recipes'] })
    },
  })
}

export function useCreateComment(slug: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: CreateCommentInput) => createComment(slug, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: commentsQueryKey(slug) })
      queryClient.setQueryData<Recipe>(['recipe', slug], (prev) => {
        if (!prev) return prev
        return {
          ...prev,
          comment_count: (prev.comment_count ?? 0) + 1,
        }
      })
    },
  })
}
