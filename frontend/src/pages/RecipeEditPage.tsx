import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Helmet } from 'react-helmet-async'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { ConfirmDeleteModal } from '@/components/ConfirmDeleteModal'
import {
  RecipeFormFields,
  type RecipeFormShape,
} from '@/components/RecipeFormFields'
import type { UseFormReturn } from 'react-hook-form'
import { useAuth } from '@/hooks/useAuth'
import { ApiRequestError, deleteRecipe, updateRecipe } from '@/lib/api'
import {
  buildRecipeFormData,
  difficultyToForm,
  type RecipeEditFormInput,
  type RecipeEditFormValues,
  recipeEditFormSchema,
} from '@/lib/recipeFormSchema'
import { fetchCategories, fetchRecipeBySlug } from '@/lib/recipes'
import type { Recipe } from '@/types'

const FORM_FIELD_KEYS = [
  'title',
  'description',
  'author_name',
  'category_id',
  'difficulty',
  'prep_minutes',
  'cook_minutes',
  'servings',
  'ingredients',
  'steps',
  'cover',
  'video',
  'website',
] as const

function recipeToDefaults(recipe: Recipe): RecipeEditFormInput {
  return {
    title: recipe.title,
    description: recipe.description ?? '',
    author_name: recipe.authorName ?? '',
    category_id: recipe.categoryId != null ? String(recipe.categoryId) : '',
    difficulty: difficultyToForm(recipe.difficulty),
    prep_minutes: recipe.prepTimeMinutes ?? 0,
    cook_minutes: recipe.cookTimeMinutes ?? 0,
    servings: recipe.servings ?? 1,
    ingredients:
      recipe.ingredients.length > 0
        ? recipe.ingredients.map((i) => ({ value: i.name }))
        : [{ value: '' }],
    steps:
      recipe.steps.length > 0
        ? recipe.steps.map((s) => ({ value: s.body }))
        : [{ value: '' }],
    website: '',
    cover: undefined,
    video: undefined,
    cover_rotate: 0,
    remove_video: false,
  }
}

export function RecipeEditPage() {
  const { slug = '' } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user, isLoading: authLoading } = useAuth()

  const [uploadPercent, setUploadPercent] = useState<number | null>(null)
  const [uploading, setUploading] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [networkFailed, setNetworkFailed] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const pendingPayloadRef = useRef<FormData | null>(null)

  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const recipeQuery = useQuery({
    queryKey: ['recipe', slug],
    queryFn: () => fetchRecipeBySlug(slug),
    enabled: slug.length > 0 && Boolean(user),
    retry: false,
  })

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: fetchCategories,
    enabled: Boolean(user) && Boolean(recipeQuery.data?.isOwner),
  })

  const form = useForm<RecipeEditFormInput, unknown, RecipeEditFormValues>({
    resolver: zodResolver(recipeEditFormSchema),
    defaultValues: {
      title: '',
      description: '',
      author_name: '',
      category_id: '',
      difficulty: 'kolay',
      prep_minutes: 0,
      cook_minutes: 0,
      servings: 4,
      ingredients: [{ value: '' }],
      steps: [{ value: '' }],
      website: '',
      cover_rotate: 0,
      remove_video: false,
    },
    mode: 'onSubmit',
  })

  const { handleSubmit, setError, reset, formState } = form

  useEffect(() => {
    if (recipeQuery.data) {
      reset(recipeToDefaults(recipeQuery.data))
    }
  }, [recipeQuery.data, reset])

  const leaveGuard = uploading || formState.isDirty

  useEffect(() => {
    if (!leaveGuard) return
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [leaveGuard])

  async function upload(formData: FormData) {
    if (!slug) return
    setFormError(null)
    setNetworkFailed(false)
    setUploading(true)
    setUploadPercent(0)
    const controller = new AbortController()
    abortRef.current = controller
    pendingPayloadRef.current = formData

    try {
      await updateRecipe(slug, formData, {
        signal: controller.signal,
        onProgress: setUploadPercent,
      })
      await queryClient.invalidateQueries({ queryKey: ['recipes'] })
      await queryClient.invalidateQueries({ queryKey: ['recipe', slug] })
      await queryClient.invalidateQueries({ queryKey: ['me', 'recipes'] })
      navigate(`/tarif/${slug}`, { state: { toast: 'Tarif güncellendi' } })
    } catch (err) {
      if (err instanceof ApiRequestError) {
        if (err.status === 422 && err.fieldErrors) {
          for (const [key, message] of Object.entries(err.fieldErrors)) {
            if ((FORM_FIELD_KEYS as readonly string[]).includes(key)) {
              setError(key as (typeof FORM_FIELD_KEYS)[number], {
                type: 'server',
                message,
              })
            } else {
              setFormError(message)
            }
          }
        } else if (err.status === 413) {
          setFormError('Dosya çok büyük')
        } else if (err.status === 403) {
          setFormError('Bu işlem için yetkin yok veya tarif bulunamadı.')
        } else if (err.status === 429) {
          setFormError(err.message)
        } else if (err.status === 0 && err.message.includes('Ağ')) {
          setNetworkFailed(true)
          setFormError('Ağ hatası. Tekrar dene.')
        } else if (err.message.includes('iptal')) {
          setFormError('Yükleme iptal edildi.')
        } else {
          setFormError(err.message)
        }
      } else {
        setFormError('Beklenmeyen bir hata oluştu.')
      }
    } finally {
      setUploading(false)
      setUploadPercent(null)
      abortRef.current = null
    }
  }

  const onSubmit = handleSubmit(async (values) => {
    const fd = buildRecipeFormData(values, { removeVideo: values.remove_video })
    await upload(fd)
  })

  async function handleDelete() {
    if (!slug) return
    setDeleting(true)
    setDeleteError(null)
    try {
      await deleteRecipe(slug)
      await queryClient.invalidateQueries({ queryKey: ['recipes'] })
      await queryClient.invalidateQueries({ queryKey: ['me', 'recipes'] })
      queryClient.removeQueries({ queryKey: ['recipe', slug] })
      navigate('/', { state: { toast: 'Tarif silindi' } })
    } catch (err) {
      if (err instanceof ApiRequestError) {
        if (err.status === 403) {
          setDeleteError('Bu işlem için yetkin yok veya tarif bulunamadı.')
        } else if (err.status === 429) {
          setDeleteError(err.message)
        } else if (err.status === 0) {
          setDeleteError('Ağ hatası. Tekrar dene.')
        } else {
          setDeleteError(err.message || 'Silme başarısız.')
        }
      } else {
        setDeleteError('Silme başarısız.')
      }
    } finally {
      setDeleting(false)
    }
  }

  const categoryOptions = useMemo(
    () => categoriesQuery.data?.items ?? [],
    [categoriesQuery.data],
  )

  if (!slug) {
    return (
      <section className="py-10 text-center">
        <h1 className="font-display text-2xl font-semibold text-ink">Tarif bulunamadı</h1>
        <Link to="/" className="mt-4 inline-block text-tomato">
          Ana sayfa
        </Link>
      </section>
    )
  }

  if (authLoading) {
    return <p className="text-ink-muted">Yükleniyor…</p>
  }

  if (!user) {
    return <Navigate to="/giris" replace state={{ from: `/tarif/${slug}/duzenle` }} />
  }

  if (recipeQuery.isLoading) {
    return (
      <div className="mx-auto max-w-2xl animate-pulse space-y-4" aria-busy aria-label="Yükleniyor">
        <Helmet>
          <title>Tarifini düzenle | Tarifler</title>
          <meta name="robots" content="noindex, nofollow" />
        </Helmet>
        <div className="h-8 w-1/2 rounded bg-cream-dark" />
        <div className="h-40 rounded bg-cream-dark" />
        <div className="h-24 rounded bg-cream-dark" />
      </div>
    )
  }

  if (recipeQuery.isError || !recipeQuery.data) {
    return (
      <section className="py-10 text-center">
        <Helmet>
          <title>Tarif yüklenemedi | Tarifler</title>
          <meta name="robots" content="noindex, nofollow" />
        </Helmet>
        <h1 className="font-display text-2xl font-semibold text-ink">Tarif yüklenemedi</h1>
        <p className="mt-2 text-ink-muted">
          {recipeQuery.error instanceof ApiRequestError
            ? recipeQuery.error.message
            : 'Bir sorun oluştu.'}
        </p>
        <button
          type="button"
          onClick={() => void recipeQuery.refetch()}
          className="mt-4 rounded-md bg-tomato px-4 py-2 text-sm text-cream"
        >
          Tekrar dene
        </button>
      </section>
    )
  }

  if (!recipeQuery.data.isOwner) {
    return (
      <section className="mx-auto max-w-[520px] space-y-4 py-8 text-center">
        <Helmet>
          <title>Yetki yok | Tarifler</title>
          <meta name="robots" content="noindex, nofollow" />
        </Helmet>
        <h1 className="font-display text-2xl font-semibold text-ink">
          Bu tarifi düzenleyemezsin
        </h1>
        <p className="text-ink-muted">Yalnızca tarif sahibi düzenleyebilir.</p>
        <Link to={`/tarif/${slug}`} className="font-extrabold text-tomato underline">
          Tarife dön
        </Link>
      </section>
    )
  }

  const recipe = recipeQuery.data

  return (
    <section className="mx-auto max-w-[820px] space-y-8">
      <Helmet>
        <title>Tarifini düzenle | Tarifler</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>

      <header className="space-y-2">
        <h1 className="font-display text-[clamp(32px,6vw,44px)] font-semibold leading-tight text-ink">
          Tarifini düzenle
        </h1>
        <p className="text-lg text-ink-muted">
          Mutfağından bir lezzet göster, herkes denesin.
        </p>
        <p className="text-sm text-ink-muted">
          Bağlantı aynı kalır:{' '}
          <span className="font-mono text-ink">/tarif/{slug}</span>
        </p>
      </header>

      <form onSubmit={onSubmit} className="space-y-6" noValidate>
        <RecipeFormFields
          form={form as unknown as UseFormReturn<RecipeFormShape>}
          categories={categoryOptions}
          categoriesLoading={categoriesQuery.isLoading}
          disabled={uploading}
          mode="edit"
          existingCoverUrl={recipe.coverImageUrl}
          existingVideoUrl={recipe.videoUrl}
        />

        {formError ? (
          <div
            className="rounded-[28px] border-2 border-berry/40 bg-berry/5 p-4 text-sm text-ink"
            role="alert"
          >
            <p className="font-extrabold">{formError}</p>
            {networkFailed ? (
              <button
                type="button"
                onClick={() => {
                  const payload = pendingPayloadRef.current
                  if (payload) void upload(payload)
                }}
                className="mt-2 inline-flex min-h-11 items-center rounded-full bg-tomato px-4 py-2 font-extrabold text-paper hover:bg-tomato-dark"
              >
                Tekrar dene
              </button>
            ) : null}
          </div>
        ) : null}

        {uploading ? (
          <div className="space-y-2 rounded-[28px] bg-paper p-4 shadow-candy">
            <div className="flex items-center justify-between text-sm font-extrabold">
              <span>Yükleniyor… {uploadPercent ?? 0}%</span>
              <button
                type="button"
                onClick={() => abortRef.current?.abort()}
                className="text-tomato hover:text-tomato-dark"
              >
                İptal
              </button>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-cream">
              <div
                className="h-full rounded-full bg-tomato transition-[width] duration-150"
                style={{ width: `${uploadPercent ?? 0}%` }}
              />
            </div>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={uploading}
            className="inline-flex min-h-12 items-center justify-center rounded-full bg-tomato px-9 py-4 text-[19px] font-extrabold text-paper shadow-btn-primary hover:bg-tomato-dark focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato disabled:opacity-60"
          >
            {uploading ? 'Yükleniyor…' : 'Değişiklikleri kaydet'}
          </button>
          <Link
            to={`/tarif/${slug}`}
            className="inline-flex min-h-11 items-center rounded-full border border-line px-5 py-2 text-sm font-extrabold text-ink hover:bg-cream"
          >
            Vazgeç
          </Link>
        </div>
      </form>

      <section
        className="space-y-3 rounded-[28px] border-2 border-berry bg-paper p-6"
        aria-labelledby="danger-zone-title"
      >
        <h2
          id="danger-zone-title"
          className="font-display text-xl font-semibold text-berry"
        >
          Tehlikeli bölge
        </h2>
        <p className="text-sm text-ink">
          Tarifi kalıcı olarak sil. Bu işlem geri alınamaz.
        </p>
        <button
          type="button"
          disabled={uploading}
          onClick={() => {
            setDeleteConfirm('')
            setDeleteError(null)
            setDeleteOpen(true)
          }}
          className="inline-flex min-h-11 items-center rounded-full bg-berry px-5 py-2 text-sm font-extrabold text-paper hover:bg-berry-dark focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-berry disabled:opacity-60"
        >
          Tarifi sil
        </button>
      </section>

      <ConfirmDeleteModal
        open={deleteOpen}
        title="Tarifi sil"
        recipeTitle={recipe.title}
        confirmValue={deleteConfirm}
        onConfirmValueChange={setDeleteConfirm}
        onClose={() => {
          if (!deleting) setDeleteOpen(false)
        }}
        onConfirm={() => void handleDelete()}
        confirming={deleting}
        error={deleteError}
      />
    </section>
  )
}
