import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Helmet } from 'react-helmet-async'
import { Link, useParams } from 'react-router-dom'
import { CommentList } from '@/components/CommentList'
import { Cookie } from '@/components/icons/FoodIcons'
import { ZoomableImage } from '@/components/ImageLightbox'
import { RatingInput } from '@/components/RatingInput'
import { ReportButton } from '@/components/ReportButton'
import { ApiRequestError } from '@/lib/api'
import {
  categoryBgClass,
  getCategoryTheme,
} from '@/lib/categoryTheme'
import { formatDifficulty, formatRelativeTr } from '@/lib/format'
import { fetchRecipeBySlug } from '@/lib/recipes'
import { scaleIngredientAmount } from '@/lib/scaleIngredientAmount'
import type { Ingredient, Recipe } from '@/types'

const PORTION_MIN = 1
const PORTION_MAX = 100

function clampPortion(n: number): number {
  return Math.min(PORTION_MAX, Math.max(PORTION_MIN, Math.round(n)))
}

export function RecipeDetailPage() {
  const { slug = '' } = useParams<{ slug: string }>()

  const query = useQuery({
    queryKey: ['recipe', slug],
    queryFn: () => fetchRecipeBySlug(slug),
    enabled: slug.length > 0,
    retry: false,
  })

  if (query.isLoading) {
    return <DetailSkeleton />
  }

  if (query.isError) {
    const notFound =
      query.error instanceof ApiRequestError && query.error.status === 404

    return (
      <section className="py-10 text-center">
        <Helmet>
          <title>{notFound ? 'Tarif bulunamadı' : 'Hata'} | Tarifler</title>
        </Helmet>
        <h1 className="font-display text-3xl font-semibold text-ink">
          {notFound ? 'Bu tarif bulunamadı' : 'Tarif yüklenemedi'}
        </h1>
        <p className="mx-auto mt-2 max-w-md text-ink-muted">
          {notFound
            ? 'Tarif kaldırılmış, gizlenmiş veya bağlantı hatalı olabilir.'
            : query.error instanceof ApiRequestError
              ? query.error.message
              : 'Bir sorun oluştu.'}
        </p>
        <Link
          to="/tarifler"
          className="mt-6 inline-block rounded-full bg-tomato px-5 py-2.5 text-sm font-extrabold text-paper hover:bg-tomato-dark focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
        >
          Tüm tariflere dön
        </Link>
      </section>
    )
  }

  const recipe = query.data
  if (!recipe) return null

  return <RecipeDetailBody recipe={recipe} slug={slug} />
}

function RecipeDetailBody({
  recipe,
  slug,
}: {
  recipe: Recipe
  slug: string
}) {
  const originalServings =
    recipe.servings != null && recipe.servings >= 1 ? recipe.servings : null
  const [portion, setPortion] = useState(() =>
    originalServings != null ? clampPortion(originalServings) : PORTION_MIN,
  )
  const [coverFailed, setCoverFailed] = useState(false)
  const [videoFailed, setVideoFailed] = useState(false)
  const [checked, setChecked] = useState<Record<string, boolean>>({})
  const theme = getCategoryTheme(
    recipe.categorySlug,
    recipe.categoryId,
    recipe.categoryName,
  )
  const Icon = theme.icon
  const showCover = Boolean(recipe.coverImageUrl) && !coverFailed

  useEffect(() => {
    if (originalServings != null) {
      setPortion(clampPortion(originalServings))
    }
  }, [originalServings, recipe.id])

  const scaleFactor =
    originalServings != null ? portion / originalServings : 1

  const totalMinutes =
    (recipe.prepTimeMinutes ?? 0) + (recipe.cookTimeMinutes ?? 0)
  const difficultyLabel = formatDifficulty(recipe.difficulty)
  const metaDescription =
    recipe.description?.slice(0, 155) ||
    `${recipe.title} tarifi — malzemeler ve yapılış adımları.`

  const avgRounded =
    recipe.averageRating !== null
      ? Math.round(recipe.averageRating)
      : 0

  function scrollToRating() {
    const section = document.getElementById('rating-section')
    if (!section) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    section.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
    window.setTimeout(() => {
      const first = section.querySelector<HTMLElement>('[data-rating-cookie="first"]')
      first?.focus()
    }, reduce ? 0 : 350)
  }

  function ingredientKey(item: Ingredient, index: number): string {
    return String(item.id ?? `${item.sortOrder}-${item.name}-${index}`)
  }

  return (
    <article className="space-y-10 overflow-x-clip">
      <Helmet>
        <title>{recipe.title} | Tarifler</title>
        <meta name="description" content={metaDescription} />
      </Helmet>

      <div className="flex flex-col gap-6 sm:flex-row sm:flex-wrap sm:items-start sm:gap-8">
        <div
          className={[
            'relative mx-auto w-full max-w-[280px] shrink-0 overflow-hidden rounded-[28px] shadow-candy sm:mx-0 sm:max-w-[320px]',
            showCover ? 'bg-line/40' : categoryBgClass(theme.bg),
          ].join(' ')}
        >
          {showCover ? (
            <ZoomableImage
              src={recipe.coverImageUrl!}
              fullSrc={recipe.coverImageUrl!}
              alt={recipe.title}
              title={recipe.title}
              caption={`${recipe.title} kapak fotoğrafı`}
              className="rounded-[28px]"
              imgClassName="aspect-[4/3] w-full object-cover"
              badgeClassName="pointer-events-none absolute bottom-3 right-3 flex size-11 items-center justify-center rounded-full bg-ink text-paper"
              onThumbError={() => setCoverFailed(true)}
            />
          ) : (
            <div
              className="flex aspect-[4/3] w-full items-center justify-center"
              role="img"
              aria-label={`${recipe.categoryName ?? 'Tarif'} görseli yok`}
            >
              <Icon size={96} />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-4 sm:min-w-[280px]">
          {recipe.categoryName && recipe.categorySlug ? (
            <Link
              to={`/tarifler?category=${encodeURIComponent(recipe.categorySlug)}`}
              className={`inline-flex rounded-full px-3 py-1 text-sm font-extrabold text-ink focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato ${categoryBgClass(theme.bg)}`}
            >
              {recipe.categoryName}
            </Link>
          ) : recipe.categoryName ? (
            <span
              className={`inline-flex rounded-full px-3 py-1 text-sm font-extrabold text-ink ${categoryBgClass(theme.bg)}`}
            >
              {recipe.categoryName}
            </span>
          ) : null}

          <h1
            className="font-display font-semibold leading-tight text-ink"
            style={{ fontSize: 'clamp(30px, 5vw, 46px)' }}
          >
            {recipe.title}
          </h1>

          {recipe.description ? (
            <p className="text-lg leading-relaxed text-ink">
              {recipe.description}
            </p>
          ) : null}

          <p className="text-base text-ink-muted">
            {recipe.authorName ? (
              <>
                Paylaşan <b className="font-extrabold text-ink">{recipe.authorName}</b>
                {' · '}
              </>
            ) : null}
            <time dateTime={recipe.createdAt}>
              {formatRelativeTr(recipe.createdAt)}
            </time>
          </p>

          <div className="flex flex-wrap gap-3">
            {totalMinutes > 0 ? (
              <InfoChip label="Süre" value={`${totalMinutes} dk`} tone="bg-butter" />
            ) : null}
            {recipe.servings ? (
              <InfoChip
                label="Porsiyon"
                value={`${recipe.servings} kişilik`}
                tone="bg-mint"
              />
            ) : null}
            {difficultyLabel ? (
              <InfoChip label="Zorluk" value={difficultyLabel} tone="bg-lilac" />
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {recipe.averageRating !== null && recipe.ratingCount > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex items-center gap-0.5" aria-hidden>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Cookie key={n} size={28} filled={n <= avgRounded} className="size-7" />
                  ))}
                </span>
                <span className="text-lg font-extrabold text-ink">
                  {recipe.averageRating.toFixed(1).replace('.', ',')}
                </span>
                <span className="text-ink-muted">· {recipe.ratingCount} oy</span>
              </div>
            ) : (
              <span className="font-extrabold text-ink-muted">Henüz puan yok</span>
            )}
            <button
              type="button"
              onClick={scrollToRating}
              className="inline-flex min-h-11 items-center rounded-full bg-paper px-[18px] py-[10px] text-sm font-extrabold text-ink shadow-candy focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
            >
              Puan ver
            </button>
          </div>
        </div>
      </div>

      {recipe.videoUrl ? (
        <section className="space-y-3">
          <h2 className="font-display text-[28px] font-semibold text-ink">
            Videolu anlatım
          </h2>
          <div className="w-full max-w-[760px] rounded-[28px] bg-paper p-3.5 shadow-candy">
            {videoFailed ? (
              <p className="rounded-[20px] bg-berry/10 px-4 py-8 text-center font-extrabold text-berry" role="alert">
                Video yüklenemedi
              </p>
            ) : (
              <div className="aspect-video overflow-hidden rounded-[20px] bg-ink">
                <video
                  className="h-full w-full object-contain"
                  controls
                  playsInline
                  preload="metadata"
                  poster={recipe.coverImageUrl ?? undefined}
                  onError={() => setVideoFailed(true)}
                >
                  <source src={recipe.videoUrl} type="video/mp4" />
                  Tarayıcınız video oynatmayı desteklemiyor.
                </video>
              </div>
            )}
          </div>
        </section>
      ) : null}

      <div className="flex flex-wrap items-start gap-7">
        <aside className="w-full max-w-full min-w-0 flex-[0_1_340px] rounded-[28px] bg-butter p-6 shadow-candy lg:sticky lg:top-6">
          <h2 className="font-display text-[26px] font-semibold text-ink">
            Malzemeler
          </h2>

          {originalServings != null ? (
            <div className="mt-3 space-y-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span
                  className="text-sm font-extrabold text-ink"
                  id="portion-label"
                >
                  Porsiyon
                </span>
                <div
                  className="inline-flex items-center"
                  role="group"
                  aria-labelledby="portion-label"
                >
                  <button
                    type="button"
                    aria-label="Porsiyon azalt"
                    disabled={portion <= PORTION_MIN}
                    onClick={() => setPortion((p) => clampPortion(p - 1))}
                    className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-xl font-extrabold text-ink hover:bg-cream disabled:opacity-40 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
                  >
                    −
                  </button>
                  <span
                    className="inline-block w-10 shrink-0 text-center text-lg font-extrabold tabular-nums text-ink"
                    aria-live="polite"
                  >
                    {portion}
                  </span>
                  <button
                    type="button"
                    aria-label="Porsiyon artır"
                    disabled={portion >= PORTION_MAX}
                    onClick={() => setPortion((p) => clampPortion(p + 1))}
                    className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-xl font-extrabold text-ink hover:bg-cream disabled:opacity-40 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
                  >
                    +
                  </button>
                </div>
                {portion !== originalServings ? (
                  <button
                    type="button"
                    onClick={() => setPortion(originalServings)}
                    className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-extrabold text-tomato underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
                  >
                    Sıfırla
                  </button>
                ) : null}
              </div>
              <p className="text-xs font-bold text-ink-muted">
                (orijinal: {originalServings} kişilik)
              </p>
              <p className="text-xs leading-snug text-ink-muted">
                Miktarlar yaklaşık hesaplanır; baharat ve süreleri tadına göre
                ayarla.
              </p>
            </div>
          ) : null}

          <ul className="mt-4 space-y-3">
            {recipe.ingredients.map((item, index) => {
              const key = ingredientKey(item, index)
              const id = `ing-${key}`
              const isOn = Boolean(checked[key])
              const scaled = scaleIngredientAmount(
                item.amount,
                item.name,
                scaleFactor,
              )
              return (
                <li key={key} className="min-w-0">
                  <label
                    htmlFor={id}
                    className="flex min-w-0 cursor-pointer items-start gap-3 text-ink"
                  >
                    <input
                      id={id}
                      type="checkbox"
                      checked={isOn}
                      onChange={() =>
                        setChecked((prev) => ({ ...prev, [key]: !prev[key] }))
                      }
                      className="mt-0.5 size-[18px] shrink-0 appearance-none rounded-full border-[3px] border-[#E3A862] bg-paper checked:border-[#E3A862] checked:bg-[#E3A862] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
                    />
                    <span
                      className={[
                        'min-w-0 flex-1 break-words leading-snug',
                        isOn ? 'text-ink-muted line-through opacity-70' : '',
                      ].join(' ')}
                    >
                      {scaled.name}
                      {scaled.amount ? (
                        <span className="text-ink-muted"> — {scaled.amount}</span>
                      ) : null}
                    </span>
                  </label>
                </li>
              )
            })}
          </ul>
        </aside>

        <section className="min-w-0 flex-[1_1_420px] rounded-[28px] bg-paper p-6 shadow-candy">
          <h2 className="font-display text-[26px] font-semibold text-ink">
            Yapılışı
          </h2>
          <ol className="mt-4 flex flex-col gap-[18px]">
            {recipe.steps.map((step, index) => (
              <li
                key={step.id ?? step.sortOrder}
                className="flex gap-3 text-ink"
              >
                <span
                  className="flex size-10 shrink-0 items-center justify-center rounded-full bg-tomato font-display text-xl font-semibold text-paper"
                  aria-hidden
                >
                  {index + 1}
                </span>
                <p className="pt-1.5 text-[17px] leading-relaxed">{step.body}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <div className="space-y-8">
        <RatingInput slug={slug} />
        <CommentList slug={slug} commentCount={recipe.comment_count ?? 0} />
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 text-sm text-ink-muted">
        <ReportButton
          targetType="recipe"
          targetId={recipe.id}
          label="Bu tarifi rapor et"
        />
      </div>
    </article>
  )
}

function InfoChip({
  label,
  value,
  tone,
}: {
  label: string
  value: string
  tone: string
}) {
  return (
    <div className={`rounded-[20px] px-[18px] py-[10px] ${tone}`}>
      <p className="text-xs font-bold text-ink-muted">{label}</p>
      <p className="text-lg font-extrabold text-ink">{value}</p>
    </div>
  )
}

function DetailSkeleton() {
  return (
    <div
      className="animate-pulse space-y-10 overflow-x-clip"
      aria-busy
      aria-label="Yükleniyor"
    >
      <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:gap-8">
        <div className="mx-auto aspect-[4/3] w-full max-w-[280px] rounded-[28px] bg-peach sm:mx-0 sm:max-w-[320px]" />
        <div className="min-w-0 flex-1 space-y-3 sm:min-w-[280px]">
          <div className="h-7 w-28 rounded-full bg-line" />
          <div className="h-10 w-3/4 rounded-full bg-line" />
          <div className="h-4 w-full max-w-md rounded-full bg-line" />
          <div className="h-4 w-1/2 rounded-full bg-line" />
          <div className="flex gap-3">
            <div className="h-14 w-24 rounded-[20px] bg-butter" />
            <div className="h-14 w-24 rounded-[20px] bg-mint" />
          </div>
        </div>
      </div>
      <div className="flex flex-wrap gap-7">
        <div className="h-56 w-full max-w-[340px] rounded-[28px] bg-butter" />
        <div className="h-56 min-w-0 flex-1 rounded-[28px] bg-line/60" />
      </div>
    </div>
  )
}
