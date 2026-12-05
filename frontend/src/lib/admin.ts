import { ApiRequestError, apiRequestEnvelopeAware } from '@/lib/api'
import { getAdminToken } from '@/lib/adminTokenStorage'

export type AdminReportsFilter = 'all' | 'auto_hidden' | 'open'

export interface AdminReportItem {
  id: number
  targetType: 'recipe' | 'comment'
  targetId: number
  reason: string | null
  reasonNote: string | null
  status: 'open' | 'resolved' | string
  createdAt: string
  targetSummary: string | null
  targetSlug: string | null
  reportCount: number | null
  isHidden: boolean | null
  recipeId: number | null
}

export interface AdminReportsPage {
  items: AdminReportItem[]
  page: number
  perPage: number
  total: number
  totalPages: number
  openCount: number
}

interface BackendReportItem {
  id: number
  target_type: 'recipe' | 'comment'
  target_id: number
  reason: string | null
  reason_note: string | null
  status: string
  created_at: string
  target_summary: string | null
  target_slug: string | null
  report_count: number | null
  is_hidden: boolean | null
  recipe_id: number | null
}

interface BackendReportsPage {
  items: BackendReportItem[]
  page: number
  per_page: number
  total: number
  total_pages: number
  open_count: number
}

function adminHeaders(): HeadersInit {
  const token = getAdminToken()
  if (!token) {
    throw new ApiRequestError('Admin oturumu yok.', 401)
  }
  return {
    'X-Admin-Token': token,
    Authorization: `Bearer ${token}`,
  }
}

function mapItem(raw: BackendReportItem): AdminReportItem {
  return {
    id: raw.id,
    targetType: raw.target_type,
    targetId: raw.target_id,
    reason: raw.reason,
    reasonNote: raw.reason_note,
    status: raw.status,
    createdAt: raw.created_at,
    targetSummary: raw.target_summary,
    targetSlug: raw.target_slug,
    reportCount: raw.report_count,
    isHidden: raw.is_hidden,
    recipeId: raw.recipe_id,
  }
}

export function getAdminReports(
  page = 1,
  filter: AdminReportsFilter = 'all',
): Promise<AdminReportsPage> {
  const params = new URLSearchParams()
  if (page > 1) params.set('page', String(page))
  if (filter === 'auto_hidden') params.set('filter', 'auto_hidden')
  if (filter === 'open') params.set('filter', 'open')
  const qs = params.toString()
  return apiRequestEnvelopeAware<BackendReportsPage>(
    `/api/admin/reports${qs ? `?${qs}` : ''}`,
    {
      method: 'GET',
      headers: adminHeaders(),
    },
  ).then((data) => ({
    items: data.items.map(mapItem),
    page: data.page,
    perPage: data.per_page,
    total: data.total,
    totalPages: data.total_pages,
    openCount: data.open_count ?? 0,
  }))
}

export async function hideAdminRecipe(id: number): Promise<void> {
  await apiRequestEnvelopeAware(`/api/admin/recipes/${id}/hide`, {
    method: 'POST',
    headers: adminHeaders(),
  })
}

export async function unhideAdminRecipe(id: number): Promise<void> {
  await apiRequestEnvelopeAware(`/api/admin/recipes/${id}/unhide`, {
    method: 'POST',
    headers: adminHeaders(),
  })
}

export async function deleteAdminRecipe(id: number): Promise<void> {
  await apiRequestEnvelopeAware(`/api/admin/recipes/${id}`, {
    method: 'DELETE',
    headers: adminHeaders(),
  })
}

export async function hideAdminComment(id: number): Promise<void> {
  await apiRequestEnvelopeAware(`/api/admin/comments/${id}/hide`, {
    method: 'POST',
    headers: adminHeaders(),
  })
}

export async function unhideAdminComment(id: number): Promise<void> {
  await apiRequestEnvelopeAware(`/api/admin/comments/${id}/unhide`, {
    method: 'POST',
    headers: adminHeaders(),
  })
}

export async function deleteAdminComment(id: number): Promise<void> {
  await apiRequestEnvelopeAware(`/api/admin/comments/${id}`, {
    method: 'DELETE',
    headers: adminHeaders(),
  })
}

/** Token doğrulamak için rapor listesini dener */
export async function verifyAdminToken(): Promise<void> {
  await getAdminReports(1)
}
