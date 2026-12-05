import { categoryBgClass, getCategoryTheme } from '@/lib/categoryTheme'

const difficultyLabel: Record<string, string> = {
  easy: 'Kolay',
  medium: 'Orta',
  hard: 'Zor',
}

export function formatDifficulty(value: string | null | undefined): string | null {
  if (!value) return null
  return difficultyLabel[value] ?? value
}

/** Göreli Türkçe tarih: "az önce", "3 saat önce", "2 gün önce" */
export function formatRelativeTr(isoOrSql: string): string {
  const normalized = isoOrSql.includes('T') ? isoOrSql : isoOrSql.replace(' ', 'T')
  const date = new Date(normalized)
  if (Number.isNaN(date.getTime())) return ''

  const diffMs = Date.now() - date.getTime()
  const sec = Math.round(diffMs / 1000)
  if (sec < 45) return 'az önce'
  const min = Math.round(sec / 60)
  if (min < 60) return `${min} dakika önce`
  const hour = Math.round(min / 60)
  if (hour < 24) return `${hour} saat önce`
  const day = Math.round(hour / 24)
  if (day < 30) return `${day} gün önce`
  const month = Math.round(day / 30)
  if (month < 12) return `${month} ay önce`
  const year = Math.round(month / 12)
  return `${year} yıl önce`
}

/** Detay placeholder — Tatlı Mutfak pastel token'ları */
export function categoryPlaceholderClass(
  slug: string | null | undefined,
  categoryId?: number | null,
  categoryName?: string | null,
): string {
  const theme = getCategoryTheme(slug, categoryId, categoryName)
  return categoryBgClass(theme.bg)
}
