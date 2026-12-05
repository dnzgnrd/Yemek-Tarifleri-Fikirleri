import { apiPostJson, apiRequestEnvelopeAware } from '@/lib/api'
import { setCsrfToken } from '@/lib/csrf'

export interface AuthUser {
  id: number
  username: string
  email: string | null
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
  email: string,
  password: string,
): Promise<AuthUser> {
  const payload = await apiPostJson<AuthEnvelope>('/api/auth/register', {
    username,
    email,
    password,
    website: '',
  })
  if (!payload?.data?.user || !payload.data.csrf_token) {
    throw new Error('Kayıt yanıtı geçersiz')
  }
  setCsrfToken(payload.data.csrf_token)
  return normalizeUser(payload.data.user)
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
  return normalizeUser(payload.data.user)
}

export async function logoutUser(): Promise<void> {
  await apiPostJson('/api/auth/logout', {})
  setCsrfToken(null)
}

/** Hesabı ve kullanıcının tariflerini siler. */
export async function deleteAccount(password: string): Promise<void> {
  const payload = await apiPostJson<{
    data: { deleted: boolean } | null
    error: unknown
  }>('/api/auth/delete-account', { password })
  if (!payload?.data?.deleted) {
    throw new Error('Hesap silinemedi')
  }
  setCsrfToken(null)
}

export async function requestPasswordReset(email: string): Promise<string> {
  const payload = await apiPostJson<{
    data: { message: string } | null
    error: unknown
  }>('/api/auth/forgot-password', { email, website: '' })
  return (
    payload?.data?.message ??
    'Eğer bu e-posta ile kayıtlı bir hesap varsa, sıfırlama bağlantısı gönderildi.'
  )
}

export async function resetPassword(
  token: string,
  password: string,
): Promise<AuthUser> {
  const payload = await apiPostJson<AuthEnvelope>('/api/auth/reset-password', {
    token,
    password,
    website: '',
  })
  if (!payload?.data?.user || !payload.data.csrf_token) {
    throw new Error('Şifre sıfırlama yanıtı geçersiz')
  }
  setCsrfToken(payload.data.csrf_token)
  return normalizeUser(payload.data.user)
}

export async function updateEmail(
  email: string,
  password: string,
): Promise<AuthUser> {
  const payload = await apiPostJson<AuthEnvelope>('/api/auth/update-email', {
    email,
    password,
  })
  if (!payload?.data?.user || !payload.data.csrf_token) {
    throw new Error('E-posta güncelleme yanıtı geçersiz')
  }
  setCsrfToken(payload.data.csrf_token)
  return normalizeUser(payload.data.user)
}

function normalizeUser(user: AuthUser): AuthUser {
  return {
    id: user.id,
    username: user.username,
    email: user.email ?? null,
  }
}
