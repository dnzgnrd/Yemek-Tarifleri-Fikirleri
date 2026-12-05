import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Helmet } from 'react-helmet-async'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ConfirmDeleteModal } from '@/components/ConfirmDeleteModal'
import {
  RecipeFormFields,
  type RecipeFormShape,
} from '@/components/RecipeFormFields'
import type { UseFormReturn } from 'react-hook-form'
import { useAuth } from '@/hooks/useAuth'
import {
  ApiRequestError,
  deleteRecipe,
  updateRecipe,
  verifyEditToken,
} from '@/lib/api'
import {
  forgetEditToken,
  getRememberedEditToken,
  rememberEditToken,
} from '@/lib/editTokenStorage'
import { claimRecipe } from '@/lib/auth'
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
    remove_video: false,
  }
}

export function RecipeEditPage() {
  const { slug = '' } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user, isLoading: authLoading } = useAuth()

  const [asOwner, setAsOwner] = useState(false)
  const [editToken, setEditToken] = useState<string | null>(null)
  const [tokenInput, setTokenInput] = useState('')
  const [rememberToken, setRememberToken] = useState(false)
  const [tokenError, setTokenError] = useState<string | null>(null)
  const [tokenBusy, setTokenBusy] = useState(false)
  const [autoTried, setAutoTried] = useState(false)
  const [staleTokenPrompt, setStaleTokenPrompt] = useState(false)
  const [claimBusy, setClaimBusy] = useState(false)

  const unlocked = asOwner || editToken !== null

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

  const gateQuery = useQuery({
    queryKey: ['recipe', slug],
    queryFn: () => fetchRecipeBySlug(slug),
    enabled: slug.length > 0,
    retry: false,
  })

  useEffect(() => {
    if (gateQuery.data?.isOwner) {
      setAsOwner(true)
    }
  }, [gateQuery.data?.isOwner])

  const recipeQuery = useQuery({
    queryKey: ['recipe', slug, 'edit'],
    queryFn: () => fetchRecipeBySlug(slug),
    enabled: slug.length > 0 && unlocked,
    retry: false,
  })

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: fetchCategories,
    enabled: unlocked,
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

  useEffect(() => {
    if (!slug || autoTried || editToken || asOwner) return
    if (gateQuery.data && gateQuery.data.isLegacy === false) {
      setAutoTried(true)
      return
    }
    const saved = getRememberedEditToken(slug)
    if (!saved) {
      setAutoTried(true)
      return
    }
    let cancelled = false
    setTokenBusy(true)
    setTokenError(null)
    void verifyEditToken(slug, saved)
      .then(() => {
        if (!cancelled) setEditToken(saved)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        if (err instanceof ApiRequestError && err.status === 403) {
          setStaleTokenPrompt(true)
          setTokenError('Kod hatalı veya tarif bulunamadı.')
        } else if (err instanceof ApiRequestError && err.status === 429) {
          setTokenError(err.message)
        } else if (err instanceof ApiRequestError && err.status === 0) {
          setTokenError('Ağ hatası. Tekrar dene.')
        } else {
          setTokenError('Doğrulama başarısız. Tekrar dene.')
        }
      })
      .finally(() => {
        if (!cancelled) {
          setTokenBusy(false)
          setAutoTried(true)
        }
      })
    return () => {
      cancelled = true
    }
  }, [slug, autoTried, editToken, asOwner, gateQuery.data])

  const leaveGuard = uploading || (unlocked && formState.isDirty)

  useEffect(() => {
    if (!leaveGuard) return
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [leaveGuard])

  async function handleVerify(e: FormEvent) {
    e.preventDefault()
    const code = tokenInput.trim()
    if (!code || !slug) return
    setTokenBusy(true)
    setTokenError(null)
    setStaleTokenPrompt(false)
    try {
      await verifyEditToken(slug, code)
      setEditToken(code)
      if (rememberToken) {
        rememberEditToken(slug, code)
      }
    } catch (err) {
      if (err instanceof ApiRequestError) {
        if (err.status === 403) {
          setTokenError('Kod hatalı veya tarif bulunamadı.')
          if (getRememberedEditToken(slug)) setStaleTokenPrompt(true)
        } else if (err.status === 429) {
          setTokenError(err.message)
        } else if (err.status === 0) {
          setTokenError('Ağ hatası. Tekrar dene.')
        } else {
          setTokenError(err.message)
        }
      } else {
        setTokenError('Doğrulama başarısız. Tekrar dene.')
      }
    } finally {
      setTokenBusy(false)
    }
  }

  async function upload(formData: FormData) {
    if (!unlocked || !slug) return
    setFormError(null)
    setNetworkFailed(false)
    setUploading(true)
    setUploadPercent(0)
    const controller = new AbortController()
    abortRef.current = controller
    pendingPayloadRef.current = formData

    try {
      await updateRecipe(slug, formData, {
        editToken: editToken ?? undefined,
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

  async function handleClaim() {
    if (!editToken || !slug || !user) return
    setClaimBusy(true)
    setFormError(null)
    try {
      await claimRecipe(slug, editToken)
      forgetEditToken(slug)
      setAsOwner(true)
      setEditToken(null)
      await queryClient.invalidateQueries({ queryKey: ['recipe', slug] })
    } catch (err) {
      setFormError(
        err instanceof ApiRequestError ? err.message : 'Hesaba bağlama başarısız.',
      )
    } finally {
      setClaimBusy(false)
    }
  }

  async function handleDelete() {
    if (!unlocked || !slug) return
    setDeleting(true)
    setDeleteError(null)
    try {
      await deleteRecipe(slug, editToken ?? undefined)
      if (editToken) forgetEditToken(slug)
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

  if (!unlocked) {
    if (authLoading || gateQuery.isLoading) {
      return <p className="text-ink-muted">Yükleniyor…</p>
    }

    if (
      gateQuery.data &&
      gateQuery.data.isLegacy === false &&
      !gateQuery.data.isOwner
    ) {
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

    return (
      <section className="mx-auto max-w-[520px] space-y-6">
        <Helmet>
          <title>Tarifi düzenle | Tarifler</title>
          <meta name="robots" content="noindex, nofollow" />
        </Helmet>
        <div className="space-y-4 rounded-[28px] bg-paper p-6 shadow-candy">
          <header className="space-y-2">
            <h1 className="font-display text-[clamp(28px,5vw,36px)] font-semibold text-ink">
              Düzenleme kodunu gir
            </h1>
            <p className="text-ink-muted">
              Hesap öncesi tarifler için. Yeni tarifler için giriş yapıp Tariflerim’den
              düzenle. Kod tarayıcıya yalnızca sen işaretlersen kaydedilir.
            </p>
          </header>

          {tokenBusy && !autoTried ? (
            <p className="text-sm text-ink-muted" aria-live="polite">
              Kayıtlı kod deneniyor…
            </p>
          ) : null}

          <form onSubmit={(e) => void handleVerify(e)} className="space-y-4">
            <div>
              <label
                className="mb-1 block text-[15px] font-extrabold text-ink"
                htmlFor="edit-token"
              >
                Düzenleme kodu
              </label>
              <input
                id="edit-token"
                type="text"
                inputMode="text"
                autoComplete="off"
                spellCheck={false}
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                disabled={tokenBusy}
                className="w-full rounded-[18px] border-0 bg-cream px-4 py-3 font-mono text-base text-ink outline-none focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-0 focus-visible:outline-tomato"
                placeholder="Yapıştır…"
              />
            </div>
            <label className="flex items-start gap-2 text-sm text-ink">
              <input
                type="checkbox"
                className="mt-1 size-[18px] rounded border-[3px] border-[#E3A862]"
                checked={rememberToken}
                disabled={tokenBusy}
                onChange={(e) => setRememberToken(e.target.checked)}
              />
              <span>Bu tarayıcıda hatırla (varsayılan kapalı)</span>
            </label>
            {tokenError ? (
              <div
                className="rounded-2xl border border-berry/40 bg-berry/5 p-3 text-sm font-bold text-berry"
                role="alert"
              >
                <p>{tokenError}</p>
                {staleTokenPrompt ? (
                  <button
                    type="button"
                    className="mt-2 text-tomato underline"
                    onClick={() => {
                      forgetEditToken(slug)
                      setStaleTokenPrompt(false)
                      setTokenError(null)
                    }}
                  >
                    Kayıtlı kodu bu tarayıcıdan sil
                  </button>
                ) : null}
              </div>
            ) : null}
            <button
              type="submit"
              disabled={tokenBusy || tokenInput.trim() === ''}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-tomato px-6 py-3 text-sm font-extrabold text-paper shadow-btn-primary hover:bg-tomato-dark focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato disabled:opacity-60 sm:w-auto"
            >
              {tokenBusy ? 'Doğrulanıyor…' : 'Devam'}
            </button>
          </form>
        </div>

        <Link
          to={`/tarif/${slug}`}
          className="inline-block text-sm text-ink-muted hover:text-ink"
        >
          ← Tarife dön
        </Link>
      </section>
    )
  }

  if (recipeQuery.isLoading) {
    return (
      <div className="mx-auto max-w-2xl animate-pulse space-y-4" aria-busy aria-label="Yükleniyor">
        <div className="h-8 w-1/2 rounded bg-cream-dark" />
        <div className="h-40 rounded bg-cream-dark" />
        <div className="h-24 rounded bg-cream-dark" />
      </div>
    )
  }

  if (recipeQuery.isError || !recipeQuery.data) {
    return (
      <section className="py-10 text-center">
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
        {user && editToken && recipe.isLegacy ? (
          <div className="rounded-2xl bg-cream p-3 text-sm text-ink">
            <p className="font-extrabold">Bu tarif henüz hesabına bağlı değil.</p>
            <button
              type="button"
              disabled={claimBusy}
              onClick={() => void handleClaim()}
              className="mt-2 font-extrabold text-tomato underline underline-offset-2 disabled:opacity-60"
            >
              {claimBusy ? 'Bağlanıyor…' : 'Hesabıma bağla (önerilir)'}
            </button>
          </div>
        ) : null}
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
