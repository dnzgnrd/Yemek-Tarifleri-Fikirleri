import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Helmet } from 'react-helmet-async'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import {
  RecipeFormFields,
  type RecipeFormShape,
} from '@/components/RecipeFormFields'
import type { UseFormReturn } from 'react-hook-form'
import { useAuth } from '@/hooks/useAuth'
import { ApiRequestError, createRecipe } from '@/lib/api'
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
      await queryClient.invalidateQueries({ queryKey: ['me', 'recipes'] })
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
    return (
      <section className="mx-auto max-w-[520px] space-y-4 rounded-[28px] bg-paper p-6 shadow-candy">
        <Helmet>
          <title>Tarif yayınlandı | Tarifler</title>
        </Helmet>
        <h1 className="font-display text-3xl font-semibold text-ink">
          Tarif yayınlandı
        </h1>
        <p className="text-ink-muted">
          <strong className="text-ink">{success.title}</strong> hesabına bağlandı.
          Düzenlemek için Tariflerim veya tarif sayfasını kullan.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            to={`/tarif/${success.slug}`}
            className="inline-flex min-h-10 items-center rounded-full bg-tomato px-4 text-sm font-extrabold text-paper hover:bg-tomato-dark"
          >
            Tarife git
          </Link>
          <button
            type="button"
            onClick={() => navigate('/tariflerim')}
            className="inline-flex min-h-10 items-center rounded-full px-4 text-sm font-extrabold text-ink underline underline-offset-2"
          >
            Tariflerim
          </button>
        </div>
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
          Tarif ekle
        </h1>
        <p className="text-lg text-ink-muted">
          Mutfağından bir lezzet göster, herkes denesin. ({user.username})
        </p>
      </header>

      <RecipeFormFields
        form={form as unknown as UseFormReturn<RecipeFormShape>}
        categories={categoryOptions}
        onSubmit={onSubmit}
        uploading={uploading}
        uploadPercent={uploadPercent}
        formError={formError}
        networkFailed={networkFailed}
        onCancelUpload={handleCancelUpload}
        onRetry={handleRetry}
      />
    </section>
  )
}
