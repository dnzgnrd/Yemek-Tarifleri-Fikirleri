import { useQuery } from '@tanstack/react-query'
import { Helmet } from 'react-helmet-async'
import { Link, Navigate } from 'react-router-dom'
import { RecipeCard } from '@/components/RecipeCard'
import { useAuth } from '@/hooks/useAuth'
import { apiGet } from '@/lib/api'
import type { RecipeSummary } from '@/types'

interface MyListResponse {
  items: RecipeSummary[]
  page: number
  perPage: number
  total: number
  totalPages: number
}

export function MyRecipesPage() {
  const { user, isLoading: authLoading } = useAuth()

  const listQuery = useQuery({
    queryKey: ['me', 'recipes'],
    queryFn: () => apiGet<MyListResponse>('/api/me/recipes'),
    enabled: Boolean(user),
  })

  if (authLoading) {
    return <p className="text-ink-muted">Yükleniyor…</p>
  }

  if (!user) {
    return <Navigate to="/giris" replace state={{ from: '/tariflerim' }} />
  }

  const items = listQuery.data?.items ?? []

  return (
    <section className="space-y-6 pb-10">
      <Helmet>
        <title>Tariflerim | Tarifler</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>

      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="font-display text-[clamp(28px,5vw,40px)] font-semibold text-ink">
            Tariflerim
          </h1>
          <p className="text-sm text-ink-muted">
            Merhaba {user.username} — senin paylaştığın tarifler.
          </p>
        </div>
        <Link
          to="/tarif-ekle"
          className="inline-flex min-h-10 items-center rounded-full bg-tomato px-4 text-sm font-extrabold text-paper hover:bg-tomato-dark focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
        >
          + Yeni tarif
        </Link>
      </header>

      {listQuery.isLoading && (
        <p className="text-ink-muted">Tarifler yükleniyor…</p>
      )}

      {listQuery.isError && (
        <p className="text-tomato" role="alert">
          Liste alınamadı. Yenilemeyi dene.
        </p>
      )}

      {!listQuery.isLoading && items.length === 0 && (
        <div className="rounded-[28px] bg-paper p-6 text-center shadow-candy">
          <p className="text-ink">Henüz tarifin yok.</p>
          <Link
            to="/tarif-ekle"
            className="mt-3 inline-block font-extrabold text-tomato underline underline-offset-2"
          >
            İlk tarifini ekle
          </Link>
        </div>
      )}

      {items.length > 0 && (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((recipe) => (
            <li key={recipe.id}>
              <RecipeCard recipe={recipe} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
