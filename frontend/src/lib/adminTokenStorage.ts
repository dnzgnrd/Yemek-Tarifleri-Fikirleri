const KEY = 'tarifler_admin_token'

export function getAdminToken(): string | null {
  try {
    const value = sessionStorage.getItem(KEY)
    return value && value.trim() !== '' ? value : null
  } catch {
    return null
  }
}

export function setAdminToken(token: string): void {
  sessionStorage.setItem(KEY, token.trim())
}

export function clearAdminToken(): void {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // ignore
  }
}
