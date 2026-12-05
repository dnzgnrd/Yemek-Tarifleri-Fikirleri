import { apiPostJson, apiRequestEnvelopeAware } from '@/lib/api'
import { setCsrfToken } from '@/lib/csrf'

export interface AuthUser {
  id: number
  username: string
}

interface MeEnvelope {
  data: { user: AuthUser | null; csrf_token: string | null } | null
  error: string | null
}

interface AuthEnvelope {
  data: { user: AuthUser; csrf_token: string } | null
  error: unknown
}

export async function fetchMe(): Promise<AuthUser | null> {
  const payload = await apiRequestEnvelopeAware<MeEnvelope>('/api/auth/me', {
    method: 'GET',
  })
  const user = payload?.data?.user ?? null
  setCsrfToken(payload?.data?.csrf_token ?? null)
  return user
}

export async function registerUser(
  username: string,
  password: string,
): Promise<AuthUser> {
  const payload = await apiPostJson<AuthEnvelope>('/api/auth/register', {
    username,
    password,
    website: '',
  })
  if (!payload?.data?.user || !payload.data.csrf_token) {
    throw new Error('Kayıt yanıtı geçersiz')
  }
  setCsrfToken(payload.data.csrf_token)
  return payload.data.user
}

export async function loginUser(
  username: string,
  password: string,
): Promise<AuthUser> {
  const payload = await apiPostJson<AuthEnvelope>('/api/auth/login', {
    username,
    password,
    website: '',
  })
  if (!payload?.data?.user || !payload.data.csrf_token) {
    throw new Error('Giriş yanıtı geçersiz')
  }
  setCsrfToken(payload.data.csrf_token)
  return payload.data.user
}

export async function logoutUser(): Promise<void> {
  await apiPostJson('/api/auth/logout', {})
  setCsrfToken(null)
}

export async function claimRecipe(
  slug: string,
  editToken: string,
): Promise<void> {
  await apiRequestEnvelopeAware(
    `/api/recipes/${encodeURIComponent(slug)}/claim`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Edit-Token': editToken,
      },
      body: JSON.stringify({ edit_token: editToken }),
    },
  )
}
