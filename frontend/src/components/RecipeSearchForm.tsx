import {
  keepPreviousData,
  useQuery,
} from '@tanstack/react-query'
import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { Cookie } from '@/components/icons/FoodIcons'
import { VoiceMicButton } from '@/components/VoiceMicButton'
import { ApiRequestError } from '@/lib/api'
import {
  categoryBgClass,
  getCategoryTheme,
} from '@/lib/categoryTheme'
import { fetchCategories, getSuggestions } from '@/lib/recipes'
import {
  categoryNameMatches,
  findCategoryWordMatchRange,
  findFoldSubstringRange,
} from '@/lib/turkishFold'
import type { Category, SuggestItem } from '@/types'

interface RecipeSearchFormProps {
  initialQ?: string
  id?: string
  compact?: boolean
}

type NavItem =
  | { kind: 'category'; category: Category }
  | { kind: 'recipe'; recipe: SuggestItem }
  | { kind: 'all'; q: string }

function HighlightRange({
  text,
  range,
}: {
  text: string
  range: { start: number; end: number } | null
}): ReactNode {
  if (!range || range.start < 0 || range.end <= range.start) {
    return text
  }
  return (
    <>
      {text.slice(0, range.start)}
      <mark className="rounded-sm bg-butter font-extrabold text-ink">
        {text.slice(range.start, range.end)}
      </mark>
      {text.slice(range.end)}
    </>
  )
}

function SuggestThumb({
  item,
}: {
  item: SuggestItem
}) {
  const [failed, setFailed] = useState(false)
  const theme = getCategoryTheme(item.category.slug, null, item.category.name)
  const Icon = theme.icon

  if (!item.cover_thumb || failed) {
    return (
      <span
        className={`flex size-11 shrink-0 items-center justify-center rounded-full ${categoryBgClass(theme.bg)}`}
        aria-hidden
      >
        <Icon size={28} className="size-7" />
      </span>
    )
  }

  return (
    <img
      src={item.cover_thumb}
      alt=""
      width={44}
      height={44}
      className="size-11 shrink-0 rounded-full object-cover"
      onError={() => setFailed(true)}
    />
  )
}

export function RecipeSearchForm({
  initialQ = '',
  id = 'recipe-search',
  compact = false,
}: RecipeSearchFormProps) {
  const navigate = useNavigate()
  const reactId = useId()
  const listboxId = `${reactId}-listbox`
  const liveId = `${reactId}-live`

  const rootRef = useRef<HTMLFormElement>(null)
  const anchorRef = useRef<HTMLDivElement>(null)
  const [q, setQ] = useState(initialQ)
  const [debouncedQ, setDebouncedQ] = useState('')
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0, width: 0 })

  useEffect(() => {
    setQ(initialQ)
    setOpen(false)
    setActiveIndex(-1)
  }, [initialQ])

  useEffect(() => {
    const trimmed = q.trim()
    const timer = window.setTimeout(() => {
      setDebouncedQ(trimmed)
    }, 150)
    return () => window.clearTimeout(timer)
  }, [q])

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: fetchCategories,
    staleTime: 60_000,
  })
  const categories = categoriesQuery.data?.items ?? []

  const matchedCategories = useMemo(() => {
    const trimmed = q.trim()
    if (trimmed.length < 1) return []
    return categories
      .filter((cat) => categoryNameMatches(cat.name, trimmed))
      .slice(0, 3)
  }, [categories, q])

  const suggestEnabled = open && debouncedQ.length >= 1

  const suggestQuery = useQuery({
    queryKey: ['recipe-suggest', debouncedQ],
    queryFn: ({ signal }) => getSuggestions(debouncedQ, signal),
    enabled: suggestEnabled,
    staleTime: 60_000,
    placeholderData: keepPreviousData,
    retry: false,
  })

  useEffect(() => {
    if (
      suggestQuery.error instanceof ApiRequestError &&
      suggestQuery.error.status === 429
    ) {
      setOpen(false)
      setActiveIndex(-1)
    }
  }, [suggestQuery.error])

  const recipes = suggestQuery.data ?? []
  const showRecipesLoading =
    suggestEnabled && suggestQuery.isFetching && recipes.length === 0

  const navItems: NavItem[] = useMemo(() => {
    const trimmed = q.trim()
    if (trimmed.length < 1) return []
    const items: NavItem[] = matchedCategories.map((category) => ({
      kind: 'category' as const,
      category,
    }))
    for (const recipe of recipes.slice(0, 6)) {
      items.push({ kind: 'recipe', recipe })
    }
    items.push({ kind: 'all', q: trimmed })
    return items
  }, [matchedCategories, recipes, q])

  const menuVisible = open && q.trim().length >= 1

  useLayoutEffect(() => {
    if (!menuVisible) return

    function updatePos() {
      const el = rootRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      setMenuPos({
        top: rect.bottom + 8,
        left: rect.left,
        width: rect.width,
      })
    }

    updatePos()
    window.addEventListener('resize', updatePos)
    window.addEventListener('scroll', updatePos, true)
    return () => {
      window.removeEventListener('resize', updatePos)
      window.removeEventListener('scroll', updatePos, true)
    }
  }, [menuVisible, q, matchedCategories.length, recipes.length])

  useEffect(() => {
    if (!menuVisible) return
    function onPointerDown(event: MouseEvent) {
      const target = event.target as Node
      if (rootRef.current?.contains(target)) return
      const menu = document.getElementById(listboxId)
      if (menu?.contains(target)) return
      setOpen(false)
      setActiveIndex(-1)
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [menuVisible, listboxId])

  function goToItem(item: NavItem) {
    setOpen(false)
    setActiveIndex(-1)
    if (item.kind === 'category') {
      navigate(`/tarifler?category=${encodeURIComponent(item.category.slug)}`)
      return
    }
    if (item.kind === 'recipe') {
      navigate(`/tarif/${encodeURIComponent(item.recipe.slug)}`)
      return
    }
    navigate(`/tarifler?q=${encodeURIComponent(item.q)}`)
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (menuVisible && activeIndex >= 0 && navItems[activeIndex]) {
      goToItem(navItems[activeIndex])
      return
    }
    const trimmed = q.trim()
    setOpen(false)
    if (trimmed) {
      navigate(`/tarifler?q=${encodeURIComponent(trimmed)}`)
    } else {
      navigate('/tarifler')
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return

    if (event.key === 'Escape') {
      event.preventDefault()
      if (menuVisible) {
        setOpen(false)
        setActiveIndex(-1)
      } else {
        setQ('')
      }
      return
    }

    if (event.key === 'Tab') {
      setOpen(false)
      setActiveIndex(-1)
      return
    }

    if (!menuVisible || navItems.length === 0) return

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((prev) => (prev + 1) % navItems.length)
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((prev) =>
        prev <= 0 ? navItems.length - 1 : prev - 1,
      )
      return
    }
    if (event.key === 'Enter' && activeIndex >= 0) {
      event.preventDefault()
      goToItem(navItems[activeIndex])
    }
  }

  const liveMessage = (() => {
    if (!menuVisible) return ''
    const catN = matchedCategories.length
    const recN = recipes.length
    if (catN === 0 && recN === 0 && !showRecipesLoading) {
      return 'Sonuç yok'
    }
    const parts: string[] = []
    if (catN > 0) parts.push(`${catN} kategori`)
    if (recN > 0) parts.push(`${recN} tarif`)
    if (parts.length === 0 && showRecipesLoading) return 'Tarifler yükleniyor'
    if (parts.length === 0) return ''
    return `${parts.join(', ')} bulundu`
  })()

  const trimmedQ = q.trim()
  const optionId = (index: number) => `${reactId}-opt-${index}`

  const menu =
    menuVisible && typeof document !== 'undefined'
      ? createPortal(
          <div
            id={listboxId}
            role="listbox"
            aria-label="Arama önerileri"
            className="scrollbar-none fixed z-[70] max-h-[min(60svh,420px)] overflow-y-auto rounded-2xl bg-paper shadow-candy"
            style={{
              top: menuPos.top,
              left: menuPos.left,
              width: menuPos.width,
            }}
          >
            {matchedCategories.length > 0 ? (
              <div role="group" aria-label="Kategoriler" className="p-2">
                <p className="px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-ink-muted">
                  Kategoriler
                </p>
                {matchedCategories.map((cat, i) => {
                  const index = i
                  const selected = activeIndex === index
                  const theme = getCategoryTheme(cat.slug, cat.id, cat.name)
                  const Icon = theme.icon
                  const range = findCategoryWordMatchRange(cat.name, trimmedQ)
                  return (
                    <div
                      key={cat.id}
                      id={optionId(index)}
                      role="option"
                      aria-selected={selected}
                      className={[
                        'flex min-h-[52px] cursor-pointer items-center gap-3 rounded-xl px-3 py-2',
                        selected ? 'bg-cream' : 'hover:bg-cream/80',
                      ].join(' ')}
                      onMouseEnter={() => setActiveIndex(index)}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => goToItem({ kind: 'category', category: cat })}
                    >
                      <span
                        className={`flex size-11 shrink-0 items-center justify-center rounded-full ${categoryBgClass(theme.bg)}`}
                        aria-hidden
                      >
                        <Icon size={28} className="size-7" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-extrabold text-ink">
                          <HighlightRange text={cat.name} range={range} />
                        </span>
                        <span className="text-sm text-ink-muted">Kategori</span>
                      </span>
                    </div>
                  )
                })}
              </div>
            ) : null}

            <div role="group" aria-label="Tarifler" className="p-2">
              <p className="px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-ink-muted">
                Tarifler
              </p>
              {showRecipesLoading ? (
                <div className="space-y-2 px-1" aria-hidden>
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="flex min-h-[52px] items-center gap-3 rounded-xl px-2"
                    >
                      <div className="size-11 animate-pulse rounded-full bg-peach motion-reduce:animate-none" />
                      <div className="flex-1 space-y-2">
                        <div className="h-3 w-2/3 animate-pulse rounded-full bg-line motion-reduce:animate-none" />
                        <div className="h-2 w-1/3 animate-pulse rounded-full bg-line motion-reduce:animate-none" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
              {!showRecipesLoading &&
                recipes.slice(0, 6).map((recipe, i) => {
                  const index = matchedCategories.length + i
                  const selected = activeIndex === index
                  const range = findFoldSubstringRange(recipe.title, trimmedQ)
                  return (
                    <div
                      key={recipe.slug}
                      id={optionId(index)}
                      role="option"
                      aria-selected={selected}
                      className={[
                        'flex min-h-[52px] cursor-pointer items-center gap-3 rounded-xl px-3 py-2',
                        selected ? 'bg-cream' : 'hover:bg-cream/80',
                      ].join(' ')}
                      onMouseEnter={() => setActiveIndex(index)}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => goToItem({ kind: 'recipe', recipe })}
                    >
                      <SuggestThumb item={recipe} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="truncate font-extrabold text-ink">
                            <HighlightRange text={recipe.title} range={range} />
                          </span>
                          {recipe.has_video ? (
                            <span className="shrink-0 rounded-full bg-ink px-2 py-0.5 text-[11px] font-extrabold text-paper">
                              Video
                            </span>
                          ) : null}
                        </span>
                        {recipe.category.name ? (
                          <span className="block truncate text-sm text-ink-muted">
                            {recipe.category.name}
                          </span>
                        ) : null}
                      </span>
                    </div>
                  )
                })}
            </div>

            {matchedCategories.length === 0 &&
            recipes.length === 0 &&
            !showRecipesLoading ? (
              <div className="flex flex-col items-center gap-2 px-4 py-6 text-center">
                <Cookie size={56} />
                <p className="text-sm font-extrabold text-ink">
                  Bu harflerle bir şey bulamadık. Başka bir kelime dene.
                </p>
              </div>
            ) : null}

            {(() => {
              const index = navItems.length - 1
              const selected = activeIndex === index
              return (
                <div
                  id={optionId(index)}
                  role="option"
                  aria-selected={selected}
                  className={[
                    'sticky bottom-0 cursor-pointer border-t border-line bg-paper px-4 py-3 text-sm font-extrabold text-tomato',
                    selected ? 'bg-cream' : '',
                  ].join(' ')}
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => goToItem({ kind: 'all', q: trimmedQ })}
                >
                  “{trimmedQ}” için tüm sonuçları gör
                </div>
              )
            })()}
          </div>,
          document.body,
        )
      : null

  return (
    <form
      ref={rootRef}
      onSubmit={onSubmit}
      className={[
        'relative flex w-full flex-col overflow-visible rounded-full bg-paper shadow-candy sm:flex-row sm:items-center',
        // Mobilde (kolon) yan/alt padding eşit; düğme gölgesi için sıkı p-1 yalnızca sm+ satırda
        compact
          ? 'mx-auto max-w-2xl gap-2 p-2 sm:gap-1.5 sm:p-1'
          : 'mx-auto max-w-2xl gap-2 p-2 sm:gap-1.5',
      ].join(' ')}
    >
      <div ref={anchorRef} className="flex min-w-0 flex-1 items-center gap-1">
        <label className="sr-only" htmlFor={id}>
          Ara
        </label>
        <input
          id={id}
          type="search"
          role="combobox"
          value={q}
          onChange={(e) => {
            const next = e.target.value
            setQ(next)
            setActiveIndex(-1)
            if (next.trim().length >= 1) setOpen(true)
            else setOpen(false)
          }}
          onKeyDown={onKeyDown}
          placeholder="Örn. mercimek, sütlaç, şiş kebap…"
          autoComplete="off"
          aria-expanded={menuVisible}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={
            menuVisible && activeIndex >= 0 ? optionId(activeIndex) : undefined
          }
          className={[
            'min-w-0 flex-1 rounded-full border-0 bg-transparent px-4 text-base text-ink outline-none',
            'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-0 focus-visible:outline-tomato',
            compact ? 'min-h-10 py-1.5 sm:px-4' : 'min-h-11 px-5 py-3',
          ].join(' ')}
        />
        <VoiceMicButton
          label="Sesli ara"
          mode="replace"
          getValue={() => q}
          setValue={(text) => {
            setQ(text)
            setActiveIndex(-1)
            if (text.trim().length >= 1) setOpen(true)
            else setOpen(false)
          }}
          className={compact ? 'size-10' : ''}
        />
      </div>
      <button
        type="submit"
        className={[
          'inline-flex w-full shrink-0 items-center justify-center rounded-full bg-saffron text-base font-extrabold text-ink shadow-btn-secondary transition duration-150 ease-out motion-safe:active:translate-y-0.5 motion-safe:active:shadow-btn-secondary-press focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato sm:w-auto',
          compact ? 'min-h-10 px-5 py-2' : 'min-h-11 px-6 py-3 sm:px-7',
        ].join(' ')}
      >
        Ara
      </button>
      <div id={liveId} className="sr-only" aria-live="polite">
        {liveMessage}
      </div>
      {menu}
    </form>
  )
}
