import { useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useRef } from 'react'
import { Helmet } from 'react-helmet-async'
import { Link, useSearchParams } from 'react-router-dom'
import { Cookie, Donut } from '@/components/icons/FoodIcons'
import { RecipeCard } from '@/components/RecipeCard'
import { RecipeSearchForm } from '@/components/RecipeSearchForm'
import { SortDropdown } from '@/components/SortDropdown'
import { ApiRequestError } from '@/lib/api'
import {
  categoryBgClass,
  getCategoryTheme,
} from '@/lib/categoryTheme'
import {
  fetchCategories,
  fetchRecipes,
  type RecipeSort,
} from '@/lib/recipes'

const sortOptions: { value: RecipeSort; label: string }[] = [
  { value: 'newest', label: 'En yeni' },
  { value: 'popular', label: 'Popüler' },
  { value: 'rating', label: 'En yüksek puan' },
]

function parseSort(raw: string | null): RecipeSort {
  if (raw === 'popular' || raw === 'rating' || raw === 'newest') return raw
  return 'newest'
}

function parsePage(raw: string | null): number {
  const n = Number.parseInt(raw ?? '1', 10)
  return Number.isFinite(n) && n >= 1 ? n : 1
}

function formatFoundCount(total: number): string {
  if (total === 0) return '0 tarif bulundu'
  if (total === 1) return '1 tarif bulundu'
  return `${total} tarif bulundu`
}

export function RecipeListPage() {
  const [params, setParams] = useSearchParams()
  const q = (params.get('q') ?? '').trim()
  const category = params.get('category') ?? ''
  const sort = parseSort(params.get('sort'))
  const page = parsePage(params.get('page'))

  const listParams = useMemo(
    () => ({ q, category, sort, page }),
    [q, category, sort, page],
  )

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: fetchCategories,
  })

  const recipesQuery = useQuery({
    queryKey: ['recipes', listParams],
    queryFn: () => fetchRecipes(listParams),
  })

  const categories = categoriesQuery.data?.items ?? []
  const selectedCategory = categories.find((c) => c.slug === category)
  const items = recipesQuery.data?.items ?? []
  const total = recipesQuery.data?.total ?? 0
  const totalPages = recipesQuery.data?.totalPages ?? 0
  const selectedChipRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const el = selectedChipRef.current
    if (!el) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollIntoView({
      inline: 'center',
      block: 'nearest',
      behavior: reduce ? 'auto' : 'smooth',
    })
  }, [category, categories])

  function patchParams(patch: Record<string, string | null>) {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(patch)) {
      if (value === null || value === '') next.delete(key)
      else next.set(key, value)
    }
    setParams(next, { replace: false })
  }

  const headingTheme = selectedCategory
    ? getCategoryTheme(
        selectedCategory.slug,
        selectedCategory.id,
        selectedCategory.name,
      )
    : null
  const HeadingIcon = headingTheme?.icon ?? Donut
  const headingBg = headingTheme ? categoryBgClass(headingTheme.bg) : 'bg-peach'

  const titleText = selectedCategory
    ? selectedCategory.name
    : q
      ? `“${q}” için sonuçlar`
      : 'Tüm tarifler'

  const pageNumbers = useMemo(() => {
    if (totalPages <= 1) return [] as number[]
    const maxButtons = 7
    if (totalPages <= maxButtons) {
      return Array.from({ length: totalPages }, (_, i) => i + 1)
    }
    const start = Math.max(1, Math.min(page - 2, totalPages - 6))
    return Array.from({ length: maxButtons }, (_, i) => start + i)
  }, [page, totalPages])

  return (
    <section className="space-y-6 sm:space-y-8">
      <Helmet>
        <title>
          {selectedCategory
            ? `${selectedCategory.name} | Tarifler`
            : q
              ? `Arama | Tarifler`
              : 'Tüm tarifler | Tarifler'}
        </title>
      </Helmet>

      <header className="flex flex-wrap items-center gap-4">
        <div
          className={`flex size-[84px] shrink-0 items-center justify-center rounded-full ${headingBg}`}
          aria-hidden
        >
          <HeadingIcon size={56} className="size-14" />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[clamp(28px,6vw,44px)] font-semibold leading-tight text-ink">
            {titleText}
          </h1>
          <p className="mt-1 text-sm font-bold text-ink-muted sm:text-base">
            {recipesQuery.isSuccess ? formatFoundCount(total) : '\u00a0'}
          </p>
        </div>
      </header>

      <div className="max-w-[560px] [&_form]:mx-0 [&_form]:max-w-none [&_form]:shadow-[0_4px_0_#F2C6D0]">
        <RecipeSearchForm id="list-search" initialQ={q} compact />
      </div>

      <div>
        <div className="scrollbar-none -mx-1 overflow-x-auto px-1 pt-2 pb-3">
          <div className="flex w-max min-w-full gap-2 sm:flex-wrap sm:justify-start">
            <button
              ref={category === '' ? selectedChipRef : undefined}
              type="button"
              aria-pressed={category === ''}
              onClick={() => patchParams({ category: null, page: null })}
              className={[
                'inline-flex min-h-11 shrink-0 items-center rounded-full px-4 py-2 text-sm font-extrabold text-ink',
                'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato',
                category === '' ? 'bg-ink text-paper' : 'bg-paper shadow-candy',
              ].join(' ')}
            >
              Tümü
            </button>
            {categories.map((cat) => {
              const theme = getCategoryTheme(cat.slug, cat.id, cat.name)
              const selected = category === cat.slug
              return (
                <button
                  key={cat.id}
                  ref={selected ? selectedChipRef : undefined}
                  type="button"
                  aria-pressed={selected}
                  onClick={() =>
                    patchParams({
                      category: selected ? null : cat.slug,
                      page: null,
                    })
                  }
                  className={[
                    'inline-flex min-h-11 shrink-0 items-center rounded-full px-4 py-2 text-sm font-extrabold text-ink',
                    'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato',
                    selected
                      ? `${categoryBgClass(theme.bg)} shadow-[inset_0_0_0_3px_#4A2A2F]`
                      : categoryBgClass(theme.bg),
                  ].join(' ')}
                >
                  {cat.name}
                </button>
              )
            })}
          </div>
        </div>

        <div className="mt-10">
          <SortDropdown
            value={sort}
            options={sortOptions}
            onChange={(next) =>
              patchParams({
                sort: next === 'newest' ? null : next,
                page: null,
              })
            }
          />
        </div>
      </div>

      <div className="mt-7 space-y-7">

        {recipesQuery.isLoading ? (
          <div
            className="grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-3"
            aria-busy
            aria-label="Yükleniyor"
          >
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-full animate-pulse rounded-[28px] bg-paper p-3.5 shadow-candy motion-reduce:animate-none"
              >
                <div
                  className={`aspect-[4/3] rounded-[20px] ${
                    ['bg-peach', 'bg-mint', 'bg-lilac', 'bg-sky', 'bg-butter', 'bg-bubblegum'][
                      i % 6
                    ]
                  }`}
                />
                <div className="space-y-2 pt-3">
                  <div className="h-4 w-1/3 rounded-full bg-line" />
                  <div className="h-6 w-2/3 rounded-full bg-line" />
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {recipesQuery.isError ? (
          <div
            className="rounded-[28px] border-2 border-berry/40 bg-berry/10 p-5 text-ink shadow-candy"
            role="alert"
          >
            <p className="font-display text-xl font-semibold text-berry">
              Tarifler yüklenemedi
            </p>
            <p className="mt-1 text-base text-ink-muted">
              {recipesQuery.error instanceof ApiRequestError
                ? recipesQuery.error.message
                : 'Bir sorun oluştu.'}
            </p>
            <button
              type="button"
              onClick={() => void recipesQuery.refetch()}
              className="mt-4 inline-flex min-h-11 items-center rounded-full bg-tomato px-7 py-3.5 text-base font-extrabold text-paper shadow-btn-primary transition duration-150 ease-out hover:bg-tomato-dark focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
            >
              Tekrar dene
            </button>
          </div>
        ) : null}

        {recipesQuery.isSuccess && items.length === 0 ? (
          <div className="flex flex-col items-center gap-4 rounded-[28px] bg-paper px-4 py-12 text-center shadow-candy">
            {selectedCategory && HeadingIcon && headingTheme ? (
              <div
                className={`flex size-[88px] items-center justify-center rounded-full ${categoryBgClass(headingTheme.bg)}`}
                aria-hidden
              >
                <HeadingIcon size={56} className="size-14" />
              </div>
            ) : (
              <Cookie size={88} />
            )}
            <p className="font-display text-2xl font-semibold text-ink">
              {selectedCategory
                ? `“${selectedCategory.name}” için henüz tarif yok.`
                : q
                  ? 'Bu aramayla tarif bulamadık. Başka bir kelime dene.'
                  : 'Burada henüz tarif yok. İlk tarifi sen paylaş!'}
            </p>
            {!q && !category ? (
              <Link
                to="/tarif-ekle"
                className="inline-flex min-h-11 items-center rounded-full bg-tomato px-7 py-3.5 text-base font-extrabold text-paper shadow-btn-primary transition duration-150 ease-out hover:bg-tomato-dark focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
              >
                + Tarif Ekle
              </Link>
            ) : null}
          </div>
        ) : null}

        {items.length > 0 ? (
          <div className="grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((recipe, index) => (
              <RecipeCard key={recipe.id} recipe={recipe} index={index} />
            ))}
          </div>
        ) : null}

        {totalPages > 1 ? (
          <nav
            className="flex flex-wrap items-center justify-center gap-2 pt-2"
            aria-label="Sayfalama"
          >
            <button
              type="button"
              disabled={page <= 1}
              aria-label="Önceki sayfa"
              onClick={() =>
                patchParams({ page: page <= 2 ? null : String(page - 1) })
              }
              className="inline-flex size-11 items-center justify-center rounded-full bg-peach text-sm font-extrabold text-ink disabled:opacity-40 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
            >
              ‹
            </button>
            {pageNumbers.map((n) => {
              const selected = n === page
              return (
                <button
                  key={n}
                  type="button"
                  aria-label={`Sayfa ${n}`}
                  aria-current={selected ? 'page' : undefined}
                  onClick={() =>
                    patchParams({ page: n <= 1 ? null : String(n) })
                  }
                  className={[
                    'inline-flex size-11 items-center justify-center rounded-full text-sm font-extrabold focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato',
                    selected
                      ? 'bg-tomato text-paper'
                      : 'bg-mint text-ink hover:bg-butter',
                  ].join(' ')}
                >
                  {n}
                </button>
              )
            })}
            <button
              type="button"
              disabled={page >= totalPages}
              aria-label="Sonraki sayfa"
              onClick={() => patchParams({ page: String(page + 1) })}
              className="inline-flex size-11 items-center justify-center rounded-full bg-peach text-sm font-extrabold text-ink disabled:opacity-40 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
            >
              ›
            </button>
          </nav>
        ) : null}
      </div>
    </section>
  )
}
