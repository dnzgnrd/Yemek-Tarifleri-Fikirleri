import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CARD_ROTATIONS,
  categoryBgClass,
  getCategoryTheme,
} from '@/lib/categoryTheme'
import { formatDifficulty } from '@/lib/format'
import type { RecipeSummary } from '@/types'

interface RecipeCardProps {
  recipe: RecipeSummary
  index?: number
}

function formatRatingTr(avg: number, count: number): string {
  const avgTr = avg.toFixed(1).replace('.', ',')
  return `${avgTr} · ${count} oy`
}

export function RecipeCard({ recipe, index = 0 }: RecipeCardProps) {
  const totalMinutes =
    (recipe.prepTimeMinutes ?? 0) + (recipe.cookTimeMinutes ?? 0)
  const theme = getCategoryTheme(
    recipe.categorySlug,
    recipe.categoryId,
    recipe.categoryName,
  )
  const Icon = theme.icon
  const tilt = CARD_ROTATIONS[index % CARD_ROTATIONS.length]
  const showVideo = Boolean(recipe.videoUrl || recipe.videoPath)

  const thumb = recipe.cover_thumb
  const full = recipe.coverImageUrl
  const [imgStage, setImgStage] = useState<'thumb' | 'full' | 'none'>(() => {
    if (thumb) return 'thumb'
    if (full) return 'full'
    return 'none'
  })

  const imgSrc =
    imgStage === 'thumb' ? thumb : imgStage === 'full' ? full : null

  const metaParts: string[] = []
  if (totalMinutes > 0) metaParts.push(`${totalMinutes} dk`)
  const difficulty = formatDifficulty(recipe.difficulty)
  if (difficulty) metaParts.push(difficulty)

  const ratingLabel =
    recipe.averageRating !== null && recipe.ratingCount > 0
      ? formatRatingTr(recipe.averageRating, recipe.ratingCount)
      : 'Henüz puan yok'

  return (
    <Link
      to={`/tarif/${recipe.slug}`}
      className="group flex h-full flex-col rounded-[28px] bg-paper p-3.5 shadow-candy transition duration-200 ease-out motion-reduce:transform-none motion-safe:hover:scale-[1.01] motion-safe:hover:rotate-0 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
      style={{ transform: `rotate(${tilt}deg)` }}
    >
      <div
        className={`relative aspect-[4/3] w-full overflow-hidden rounded-[20px] ${
          imgSrc ? 'bg-line/40' : categoryBgClass(theme.bg)
        }`}
      >
        {imgSrc ? (
          <img
            key={imgSrc}
            src={imgSrc}
            alt={recipe.title}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
            onError={() => {
              if (imgStage === 'thumb' && full) {
                setImgStage('full')
                return
              }
              setImgStage('none')
            }}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <Icon size={72} className="size-[42%] max-h-24 max-w-24" />
          </div>
        )}

        {showVideo ? (
          <span className="absolute left-3 top-3 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-ink px-3 py-1 text-sm font-extrabold text-paper">
            <svg width="10" height="12" viewBox="0 0 10 12" aria-hidden="true">
              <path d="M1 1.5v9l8-4.5z" fill="currentColor" />
            </svg>
            Video
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col gap-2 pt-3">
        {recipe.categoryName ? (
          <span
            className={`inline-flex w-fit rounded-full px-3 py-0.5 text-xs font-extrabold text-ink ${categoryBgClass(theme.bg)}`}
          >
            {recipe.categoryName}
          </span>
        ) : null}

        <h2 className="line-clamp-2 font-display text-[22px] font-semibold leading-snug text-ink">
          {recipe.title}
        </h2>

        <div className="mt-auto space-y-1 text-base text-ink-muted">
          {metaParts.length > 0 ? <p>{metaParts.join(' · ')}</p> : null}
          <p>{ratingLabel}</p>
        </div>
      </div>
    </Link>
  )
}
