const STORAGE_KEY = 'tarifler.editTokens'

type TokenMap = Record<string, string>

function readMap(): TokenMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object') return {}
    return parsed as TokenMap
  } catch {
    return {}
  }
}

function writeMap(map: TokenMap): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(map))
}

export function rememberEditToken(slug: string, editToken: string): void {
  const map = readMap()
  map[slug] = editToken
  writeMap(map)
}

export function getRememberedEditToken(slug: string): string | null {
  return readMap()[slug] ?? null
}

export function hasRememberedEditToken(slug: string): boolean {
  return getRememberedEditToken(slug) !== null
}

export function forgetEditToken(slug: string): void {
  const map = readMap()
  if (!(slug in map)) return
  delete map[slug]
  if (Object.keys(map).length === 0) {
    localStorage.removeItem(STORAGE_KEY)
    return
  }
  writeMap(map)
}
