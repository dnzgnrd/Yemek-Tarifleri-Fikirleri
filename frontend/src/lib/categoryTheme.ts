import type { ComponentType } from 'react'
import {
  Bowl,
  Carrot,
  Cookie,
  Croissant,
  Cupcake,
  Egg,
  Fish,
  Leaf,
  PizzaSlice,
  Popcorn,
  TeaCup,
} from '@/components/icons/FoodIcons'
import { turkishFold } from '@/lib/turkishFold'

export type PastelTone =
  | 'peach'
  | 'bubblegum'
  | 'mint'
  | 'sky'
  | 'butter'
  | 'lilac'

export type FoodIconComponent = ComponentType<{ size?: number; className?: string }>

export interface CategoryTheme {
  icon: FoodIconComponent
  bg: PastelTone
}

const PASTEL_CYCLE: PastelTone[] = [
  'peach',
  'bubblegum',
  'mint',
  'sky',
  'butter',
  'lilac',
]

/** Seed slug → ikon + pastel */
const BY_SLUG: Record<string, CategoryTheme> = {
  corbalar: { icon: Bowl, bg: 'peach' },
  'ana-yemekler': { icon: PizzaSlice, bg: 'bubblegum' },
  tatlilar: { icon: Cupcake, bg: 'lilac' },
  salatalar: { icon: Leaf, bg: 'mint' },
  kahvaltiliklar: { icon: Egg, bg: 'sky' },
  'hamur-isleri': { icon: Croissant, bg: 'butter' },
  atistirmaliklar: { icon: Popcorn, bg: 'peach' },
  icecekler: { icon: TeaCup, bg: 'bubblegum' },
  vejetaryen: { icon: Carrot, bg: 'lilac' },
  'deniz-urunleri': { icon: Fish, bg: 'mint' },
}

/** Seed id sırası (1…10) — slug gelmese bile doğru ikon */
const BY_ID: Record<number, CategoryTheme> = {
  1: BY_SLUG.corbalar,
  2: BY_SLUG['ana-yemekler'],
  3: BY_SLUG.tatlilar,
  4: BY_SLUG.salatalar,
  5: BY_SLUG.kahvaltiliklar,
  6: BY_SLUG['hamur-isleri'],
  7: BY_SLUG.atistirmaliklar,
  8: BY_SLUG.icecekler,
  9: BY_SLUG.vejetaryen,
  10: BY_SLUG['deniz-urunleri'],
}

/** Türkçe ad (düzleştirilmiş) → tema */
const BY_NAME_FOLD: Record<string, CategoryTheme> = {
  corbalar: BY_SLUG.corbalar,
  'ana yemekler': BY_SLUG['ana-yemekler'],
  tatlilar: BY_SLUG.tatlilar,
  salatalar: BY_SLUG.salatalar,
  kahvaltiliklar: BY_SLUG.kahvaltiliklar,
  'hamur isleri': BY_SLUG['hamur-isleri'],
  atistirmaliklar: BY_SLUG.atistirmaliklar,
  icecekler: BY_SLUG.icecekler,
  vejetaryen: BY_SLUG.vejetaryen,
  'deniz urunleri': BY_SLUG['deniz-urunleri'],
}

const BG_CLASS: Record<PastelTone, string> = {
  peach: 'bg-peach',
  bubblegum: 'bg-bubblegum',
  mint: 'bg-mint',
  sky: 'bg-sky',
  butter: 'bg-butter',
  lilac: 'bg-lilac',
}

function hashSlug(slug: string): number {
  let h = 0
  for (let i = 0; i < slug.length; i++) {
    h = (h + slug.charCodeAt(i) * (i + 1)) % PASTEL_CYCLE.length
  }
  return h
}

function normalizeSlug(slug: string): string {
  return slug.trim().replace(/_/g, '-')
}

/** Kategori slug / ad / id → ikon + pastel; bilinmeyende Cookie */
export function getCategoryTheme(
  slug: string | null | undefined,
  categoryId?: number | null,
  categoryName?: string | null,
): CategoryTheme {
  if (slug) {
    const key = normalizeSlug(slug)
    if (BY_SLUG[key]) return BY_SLUG[key]
  }

  if (categoryName) {
    const folded = turkishFold(categoryName.trim())
    if (BY_NAME_FOLD[folded]) return BY_NAME_FOLD[folded]
  }

  if (categoryId != null && categoryId > 0 && BY_ID[categoryId]) {
    return BY_ID[categoryId]
  }

  const idx =
    categoryId != null && categoryId > 0
      ? (categoryId - 1) % PASTEL_CYCLE.length
      : hashSlug(slug ?? categoryName ?? 'default')
  return { icon: Cookie, bg: PASTEL_CYCLE[idx] ?? 'butter' }
}

export function categoryBgClass(tone: PastelTone): string {
  return BG_CLASS[tone]
}

export const BLOB_RADII = [
  '46% 54% 52% 48% / 52% 46% 54% 48%',
  '54% 46% 48% 52% / 48% 54% 46% 52%',
  '48% 52% 54% 46% / 54% 48% 52% 46%',
  '52% 48% 46% 54% / 46% 52% 48% 54%',
  '50% 50% 55% 45% / 55% 45% 50% 50%',
  '45% 55% 50% 50% / 50% 50% 45% 55%',
] as const

export const TILE_ROTATIONS = [-4, 3, -3, 4] as const
export const CARD_ROTATIONS = [-1.5, 1.5, -1] as const
