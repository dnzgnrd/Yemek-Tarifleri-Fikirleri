import { useQuery } from '@tanstack/react-query'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { CategoryTile } from '@/components/CategoryTile'
import { RecipeSearchForm } from '@/components/RecipeSearchForm'
import { fetchCategories } from '@/lib/recipes'

export function HomePage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()

  // Eski /?category=&q= bağlantıları → /tarifler
  if (
    params.has('category') ||
    params.has('q') ||
    params.has('sort') ||
    params.has('page')
  ) {
    return <Navigate to={`/tarifler?${params.toString()}`} replace />
  }

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: fetchCategories,
  })
  const categories = categoriesQuery.data?.items ?? []

  return (
    <section className="flex min-h-0 flex-1 flex-col justify-center gap-[clamp(0.35rem,1.4svh,0.85rem)] overflow-hidden">
      <header className="mx-auto max-w-3xl shrink-0 space-y-[clamp(0.15rem,0.6svh,0.4rem)] text-center">
        <h1
          className="font-display font-semibold leading-tight text-ink"
          style={{ fontSize: 'clamp(22px, 4.8svh, 44px)' }}
        >
          Bugün ne pişirsek?
        </h1>
        <p
          className="text-ink-muted"
          style={{ fontSize: 'clamp(13px, 1.9svh, 16px)' }}
        >
          Herkesin tarifi, herkesin sofrası. Ara, bak, kendi lezzetini paylaş.
        </p>
      </header>

      <div className="relative z-20 w-full shrink-0">
        <RecipeSearchForm id="home-search" compact />
      </div>

      <div className="flex min-h-0 shrink justify-center">
        <div className="flex w-full max-w-3xl flex-col gap-[clamp(0.25rem,1svh,0.6rem)]">
          <h2
            className="shrink-0 text-center font-display font-semibold text-ink"
            style={{ fontSize: 'clamp(16px, 2.6svh, 22px)' }}
          >
            Canın ne çekiyor?
          </h2>
          <div className="-mx-1 overflow-x-clip px-1 py-[clamp(0.2rem,0.8svh,0.5rem)] sm:px-2">
            <div className="mx-auto grid grid-cols-3 justify-items-center gap-x-2 gap-y-[clamp(0.35rem,1.2svh,0.75rem)] md:grid-cols-5 md:gap-x-3">
              {categories.map((cat, index) => (
                <CategoryTile
                  key={cat.id}
                  slug={cat.slug}
                  name={cat.name}
                  categoryId={cat.id}
                  index={index}
                  onSelect={(slug) => {
                    navigate(`/tarifler?category=${encodeURIComponent(slug)}`)
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="flex shrink-0 justify-center [@media(max-height:639px)]:hidden">
        <Link
          to="/tarifler"
          className="inline-flex min-h-9 items-center rounded-full bg-saffron px-4 py-1.5 text-sm font-extrabold text-ink shadow-btn-secondary transition duration-150 ease-out hover:brightness-95 motion-safe:active:translate-y-0.5 motion-safe:active:shadow-btn-secondary-press focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
        >
          Tüm tarifleri gör
        </Link>
      </div>
    </section>
  )
}
