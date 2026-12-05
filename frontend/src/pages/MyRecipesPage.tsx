import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Helmet } from 'react-helmet-async'
import { Link, Navigate } from 'react-router-dom'
import { ConfirmDeleteModal } from '@/components/ConfirmDeleteModal'
import { RecipeCard } from '@/components/RecipeCard'
import { useAuth } from '@/hooks/useAuth'
import { ApiRequestError, apiGet, deleteRecipe } from '@/lib/api'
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
  const queryClient = useQueryClient()

  const [deleteTarget, setDeleteTarget] = useState<RecipeSummary | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const listQuery = useQuery({
    queryKey: ['me', 'recipes', user?.id ?? 0],
    queryFn: () => apiGet<MyListResponse>('/api/me/recipes'),
    enabled: Boolean(user),
    staleTime: 0,
    refetchOnMount: 'always',
  })

  if (authLoading) {
    return <p className="text-ink-muted">Yükleniyor…</p>
  }

  if (!user) {
    return <Navigate to="/giris" replace state={{ from: '/tariflerim' }} />
  }

  const items = listQuery.data?.items ?? []

  async function handleDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    setDeleteError(null)
    try {
      await deleteRecipe(deleteTarget.slug)
      await queryClient.invalidateQueries({ queryKey: ['recipes'] })
      await queryClient.resetQueries({ queryKey: ['me', 'recipes'] })
      queryClient.removeQueries({ queryKey: ['recipe', deleteTarget.slug] })
      setDeleteTarget(null)
      setDeleteConfirm('')
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setDeleteError(
          err.status === 403
            ? 'Bu işlem için yetkin yok veya tarif bulunamadı.'
            : err.message || 'Silme başarısız.',
        )
      } else {
        setDeleteError('Silme başarısız.')
      }
    } finally {
      setDeleting(false)
    }
  }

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
        <div className="flex flex-wrap gap-2">
          <Link
            to="/hesabim"
            className="inline-flex min-h-10 items-center rounded-full px-4 text-sm font-extrabold text-ink underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
          >
            Hesabım
          </Link>
          <Link
            to="/tarif-ekle"
            className="inline-flex min-h-10 items-center rounded-full bg-tomato px-4 text-sm font-extrabold text-paper hover:bg-tomato-dark focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
          >
            + Yeni tarif
          </Link>
        </div>
      </header>

      {listQuery.isLoading && (
        <p className="text-ink-muted">Tarifler yükleniyor…</p>
      )}

      {listQuery.isError && (
        <div className="space-y-2" role="alert">
          <p className="text-tomato">Liste alınamadı.</p>
          <button
            type="button"
            onClick={() => void listQuery.refetch()}
            className="font-extrabold text-tomato underline underline-offset-2"
          >
            Yenile
          </button>
        </div>
      )}

      {!listQuery.isLoading && !listQuery.isError && items.length === 0 && (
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
        <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((recipe, index) => (
            <li key={recipe.id} className="flex flex-col gap-3">
              <RecipeCard recipe={recipe} index={index} />
              <div className="flex gap-2 px-1">
                <Link
                  to={`/tarif/${recipe.slug}/duzenle`}
                  className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-saffron px-4 text-sm font-extrabold text-ink hover:brightness-95 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
                >
                  Düzenle
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteConfirm('')
                    setDeleteError(null)
                    setDeleteTarget(recipe)
                  }}
                  className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-berry px-4 text-sm font-extrabold text-paper hover:opacity-90 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-berry"
                >
                  Sil
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDeleteModal
        open={deleteTarget !== null}
        title="Tarifi sil"
        recipeTitle={deleteTarget?.title ?? ''}
        confirmValue={deleteConfirm}
        onConfirmValueChange={setDeleteConfirm}
        confirming={deleting}
        error={deleteError}
        onClose={() => {
          if (!deleting) {
            setDeleteTarget(null)
            setDeleteConfirm('')
            setDeleteError(null)
          }
        }}
        onConfirm={() => {
          void handleDelete()
        }}
      />
    </section>
  )
}
