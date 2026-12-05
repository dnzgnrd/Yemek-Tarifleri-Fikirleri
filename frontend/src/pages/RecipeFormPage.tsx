import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Helmet } from 'react-helmet-async'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { ConfirmDeleteModal } from '@/components/ConfirmDeleteModal'
import {
  RecipeFormFields,
  type RecipeFormShape,
} from '@/components/RecipeFormFields'
import type { UseFormReturn } from 'react-hook-form'
import { useAuth } from '@/hooks/useAuth'
import { ApiRequestError, createRecipe, deleteRecipe } from '@/lib/api'
import {
  buildRecipeFormData,
  type RecipeFormInput,
  type RecipeFormValues,
  recipeFormSchema,
} from '@/lib/recipeFormSchema'
import { fetchCategories } from '@/lib/recipes'
import { scrollToFirstFormError } from '@/lib/scrollToFormError'

type SuccessState = { slug: string; title: string }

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

export function RecipeFormPage() {
  const { user, isLoading: authLoading } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: fetchCategories,
    enabled: Boolean(user),
  })

  const [success, setSuccess] = useState<SuccessState | null>(null)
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

  const form = useForm<RecipeFormInput, unknown, RecipeFormValues>({
    resolver: zodResolver(recipeFormSchema),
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
      video: undefined,
      cover_rotate: 0,
    },
    mode: 'onSubmit',
  })

  const { handleSubmit, setError, formState } = form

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

  async function upload(formData: FormData, title: string) {
    setFormError(null)
    setNetworkFailed(false)
    setUploading(true)
    setUploadPercent(0)
    const controller = new AbortController()
    abortRef.current = controller
    pendingPayloadRef.current = formData

    try {
      const result = await createRecipe(formData, {
        signal: controller.signal,
        onProgress: setUploadPercent,
      })
      await queryClient.invalidateQueries({ queryKey: ['recipes'] })
      // Kullanıcıya özel liste: cache’i sıfırla ki Tariflerim hemen görsün
      await queryClient.resetQueries({ queryKey: ['me', 'recipes'] })
      setSuccess({ slug: result.slug, title })
    } catch (err) {
      if (err instanceof ApiRequestError) {
        if (err.status === 401) {
          setFormError('Giriş yapman gerekiyor.')
        } else if (err.status === 422 && err.fieldErrors) {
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
        } else if (err.status === 0 && err.message.includes('Ağ')) {
          setNetworkFailed(true)
          setFormError(err.message)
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

  const onSubmit = handleSubmit(
    async (values) => {
      const fd = buildRecipeFormData(values)
      await upload(fd, values.title.trim())
    },
    (errors) => {
      scrollToFirstFormError(errors)
    },
  )

  function handleCancelUpload() {
    abortRef.current?.abort()
  }

  function handleRetry() {
    const payload = pendingPayloadRef.current
    const title = form.getValues('title').trim()
    if (!payload) return
    void upload(payload, title)
  }

  const categoryOptions = useMemo(
    () => categoriesQuery.data?.items ?? [],
    [categoriesQuery.data],
  )

  if (authLoading) {
    return <p className="text-ink-muted">Yükleniyor…</p>
  }

  if (!user) {
    return (
      <Navigate to="/giris" replace state={{ from: '/tarif-ekle' }} />
    )
  }

  if (success) {
    const published = success

    async function handleDeletePublished() {
      setDeleting(true)
      setDeleteError(null)
      try {
        await deleteRecipe(published.slug)
        await queryClient.invalidateQueries({ queryKey: ['recipes'] })
        await queryClient.invalidateQueries({ queryKey: ['me', 'recipes'] })
        queryClient.removeQueries({ queryKey: ['recipe', published.slug] })
        navigate('/tariflerim', { state: { toast: 'Tarif silindi' }, replace: true })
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
      <section className="mx-auto max-w-[520px] space-y-5 rounded-[28px] bg-paper p-6 shadow-candy">
        <Helmet>
          <title>Tarif yayınlandı | Tarifler</title>
        </Helmet>
        <h1 className="font-display text-3xl font-semibold text-ink">
          Tarif yayınlandı
        </h1>
        <p className="text-ink-muted">
          <strong className="text-ink">{published.title}</strong> hesabına bağlandı.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Link
            to={`/tarif/${published.slug}`}
            className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-tomato px-6 text-base font-extrabold text-paper shadow-btn-primary hover:bg-tomato-dark focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato sm:w-auto"
          >
            Tarife git
          </Link>
          <Link
            to={`/tarif/${published.slug}/duzenle`}
            className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-saffron px-6 text-base font-extrabold text-ink shadow-candy hover:brightness-95 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato sm:w-auto"
          >
            Düzenle
          </Link>
          <button
            type="button"
            onClick={() => {
              setDeleteConfirm('')
              setDeleteError(null)
              setDeleteOpen(true)
            }}
            className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-berry px-6 text-base font-extrabold text-paper hover:opacity-90 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-berry sm:w-auto"
          >
            Sil
          </button>
          <button
            type="button"
            onClick={() => navigate('/tariflerim')}
            className="inline-flex min-h-12 w-full items-center justify-center rounded-full border-2 border-line bg-cream px-6 text-base font-extrabold text-ink hover:bg-paper focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato sm:w-auto"
          >
            Tariflerim
          </button>
        </div>

        <ConfirmDeleteModal
          open={deleteOpen}
          title="Tarifi kaldır"
          recipeTitle={published.title}
          confirmValue={deleteConfirm}
          onConfirmValueChange={setDeleteConfirm}
          confirming={deleting}
          error={deleteError}
          onClose={() => {
            if (!deleting) {
              setDeleteOpen(false)
              setDeleteConfirm('')
              setDeleteError(null)
            }
          }}
          onConfirm={() => {
            void handleDeletePublished()
          }}
        />
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-[820px] space-y-6">
      <Helmet>
        <title>Tarif ekle | Tarifler</title>
        <meta
          name="description"
          content="Yemek tarifini kapak görseli ve isteğe bağlı video ile ekle."
        />
      </Helmet>

      <header className="space-y-2">
        <h1 className="font-display text-[clamp(32px,6vw,44px)] font-semibold leading-tight text-ink">
          Tarifini paylaş
        </h1>
        <p className="text-lg text-ink-muted">
          Mutfağından bir lezzet göster, herkes denesin. ({user.username})
        </p>
      </header>

      <form onSubmit={onSubmit} className="space-y-6" noValidate>
        <RecipeFormFields
          form={form as unknown as UseFormReturn<RecipeFormShape>}
          categories={categoryOptions}
          categoriesLoading={categoriesQuery.isLoading}
          disabled={uploading}
          mode="create"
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
                onClick={handleRetry}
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
                onClick={handleCancelUpload}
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

        <div className="flex flex-wrap items-center gap-3 pb-4">
          <button
            type="submit"
            disabled={uploading}
            className="inline-flex min-h-12 items-center justify-center rounded-full bg-tomato px-9 py-4 text-[19px] font-extrabold text-paper shadow-btn-primary hover:bg-tomato-dark focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato disabled:opacity-60"
          >
            {uploading ? 'Yükleniyor…' : 'Tarifi paylaş'}
          </button>
        </div>
      </form>
    </section>
  )
}
