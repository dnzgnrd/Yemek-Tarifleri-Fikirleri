import { apiGet, apiPostJson } from '@/lib/api'
import type { Comment, CommentsPage } from '@/types'

interface BackendComment {
  id: number
  parent_id: number | null
  author_name: string
  body: string
  created_at: string
  replies?: BackendComment[]
}

interface BackendCommentsPage {
  items: BackendComment[]
  page: number
  per_page: number
  total: number
  total_pages: number
}

function mapComment(raw: BackendComment): Comment {
  return {
    id: raw.id,
    parentId: raw.parent_id,
    authorName: raw.author_name,
    body: raw.body,
    createdAt: raw.created_at,
    replies: raw.replies?.map(mapComment),
  }
}

export function getComments(
  slug: string,
  params: { page?: number; perPage?: number } = {},
): Promise<CommentsPage> {
  const search = new URLSearchParams()
  if (params.page && params.page > 1) search.set('page', String(params.page))
  if (params.perPage) search.set('per_page', String(params.perPage))
  const qs = search.toString()

  return apiGet<BackendCommentsPage>(
    `/api/recipes/${encodeURIComponent(slug)}/comments${qs ? `?${qs}` : ''}`,
  ).then((data) => ({
    items: data.items.map(mapComment),
    page: data.page,
    perPage: data.per_page,
    total: data.total,
    totalPages: data.total_pages,
  }))
}

export interface CreateCommentInput {
  author_name: string
  body: string
  parent_id?: number | null
  website?: string
}

export function createComment(slug: string, input: CreateCommentInput): Promise<Comment> {
  return apiPostJson<BackendComment>(
    `/api/recipes/${encodeURIComponent(slug)}/comments`,
    {
      author_name: input.author_name,
      body: input.body,
      parent_id: input.parent_id ?? null,
      website: input.website ?? '',
    },
  ).then(mapComment)
}
