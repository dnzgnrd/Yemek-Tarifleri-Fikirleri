import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Film,
  Plus,
  X,
} from 'lucide-react'
import {
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
} from 'react'
import {
  Controller,
  type FieldErrors,
  type UseFormReturn,
  useFieldArray,
} from 'react-hook-form'
import { ZoomableImage } from '@/components/ImageLightbox'
import { VoiceMicButton } from '@/components/VoiceMicButton'
import {
  categoryBgClass,
  getCategoryTheme,
} from '@/lib/categoryTheme'
import { formatBytes } from '@/lib/formatBytes'
import {
  type CoverRotateDegrees,
  validateCoverFile,
  validateVideoFile,
} from '@/lib/recipeFormSchema'
import type { Category } from '@/types'

export const recipeFieldClass =
  'w-full rounded-[18px] border-0 bg-cream px-4 py-3 text-base text-ink outline-none focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-0 focus-visible:outline-tomato disabled:opacity-60'
export const recipeLabelClass = 'mb-1 block text-[15px] font-extrabold text-ink'

const mediaHintClass = 'mb-2 min-h-10 text-sm leading-snug text-ink-muted'
const mediaDropzoneClass =
  'flex h-[17.5rem] flex-col items-center justify-center rounded-3xl border-[3px] border-dashed bg-cream p-4 text-center sm:h-[18.5rem] sm:p-5'
const mediaPreviewFrameClass =
  'relative mx-auto aspect-[4/3] w-full max-w-[14rem] overflow-hidden rounded-[20px] bg-ink/5'

type LineItem = { value: string }

export interface RecipeFormShape {
  title: string
  description: string
  author_name: string
  category_id: string
  difficulty: 'kolay' | 'orta' | 'zor'
  prep_minutes: number
  cook_minutes: number
  servings: number
  ingredients: LineItem[]
  steps: LineItem[]
  website: string
  cover?: File
  video?: File
  cover_rotate: CoverRotateDegrees
  remove_video?: boolean
}

interface RecipeFormFieldsProps {
  form: UseFormReturn<RecipeFormShape>
  categories: Category[]
  categoriesLoading?: boolean
  disabled?: boolean
  mode: 'create' | 'edit'
  existingCoverUrl?: string | null
  existingVideoUrl?: string | null
}

const DIFFICULTY_OPTIONS: {
  value: 'kolay' | 'orta' | 'zor'
  label: string
  tone: string
}[] = [
  { value: 'kolay', label: 'Kolay', tone: 'bg-mint' },
  { value: 'orta', label: 'Orta', tone: 'bg-butter' },
  { value: 'zor', label: 'Zor', tone: 'bg-bubblegum' },
]

function FieldError({ id, message }: { id?: string; message?: string }) {
  if (!message) return null
  return (
    <p
      id={id}
      className="mt-1 flex items-start gap-1.5 text-sm font-bold text-berry"
      role="alert"
    >
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{message}</span>
    </p>
  )
}

function FormCard({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <section className="space-y-4 rounded-[28px] bg-paper p-6 shadow-candy">
      <h2 className="font-display text-[26px] font-semibold text-ink">{title}</h2>
      {children}
    </section>
  )
}

export function RecipeFormFields({
  form,
  categories,
  categoriesLoading = false,
  disabled = false,
  mode,
  existingCoverUrl = null,
  existingVideoUrl = null,
}: RecipeFormFieldsProps) {
  const {
    register,
    control,
    setError,
    setValue,
    getValues,
    watch,
    clearErrors,
    formState: { errors },
  } = form

  const typedErrors = errors as FieldErrors<RecipeFormShape>
  const ingredientsArray = useFieldArray({ control, name: 'ingredients' })
  const stepsArray = useFieldArray({ control, name: 'steps' })

  const cover = watch('cover')
  const video = watch('video')
  const coverRotate = (watch('cover_rotate') ?? 0) as CoverRotateDegrees
  const removeVideo = Boolean(watch('remove_video'))
  const titleValue = watch('title') ?? ''
  const descriptionValue = watch('description') ?? ''
  const categoryId = watch('category_id') ?? ''
  const difficulty = watch('difficulty') ?? 'kolay'
  const formTitle = titleValue.trim() || 'Kapak'

  const [coverPreview, setCoverPreview] = useState<string | null>(null)
  const [coverDrag, setCoverDrag] = useState(false)
  const [videoDrag, setVideoDrag] = useState(false)
  const coverInputRef = useRef<HTMLInputElement | null>(null)
  const videoInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (cover instanceof File) {
      const url = URL.createObjectURL(cover)
      setCoverPreview(url)
      return () => {
        URL.revokeObjectURL(url)
      }
    }
    setCoverPreview(null)
  }, [cover])

  const displayCover = coverPreview ?? (mode === 'edit' ? existingCoverUrl : null)
  const coverSwapped = coverRotate === 90 || coverRotate === 270

  function bumpCoverRotate() {
    const next = ((coverRotate + 90) % 360) as CoverRotateDegrees
    setValue('cover_rotate', next, { shouldDirty: true })
  }
  const showExistingVideo =
    mode === 'edit' && Boolean(existingVideoUrl) && !removeVideo && !(video instanceof File)

  function moveItem(type: 'ingredients' | 'steps', index: number, direction: -1 | 1) {
    const fields = type === 'ingredients' ? ingredientsArray : stepsArray
    const next = index + direction
    if (next < 0 || next >= fields.fields.length) return
    fields.move(index, next)
  }

  function applyCoverFile(file: File | null, input?: HTMLInputElement | null) {
    clearErrors('cover')
    setValue('cover_rotate', 0, { shouldDirty: true })
    if (file) {
      const msg = validateCoverFile(file)
      if (msg) {
        setError('cover', { type: 'validate', message: msg })
        setValue('cover', undefined, { shouldDirty: true })
        if (input) input.value = ''
        return
      }
    }
    setValue('cover', file ?? undefined, { shouldDirty: true, shouldValidate: true })
  }

  function applyVideoFile(file: File | null, input?: HTMLInputElement | null) {
    clearErrors('video')
    if (file) {
      const msg = validateVideoFile(file)
      if (msg) {
        setError('video', { type: 'validate', message: msg })
        setValue('video', undefined, { shouldDirty: true })
        if (input) input.value = ''
        return
      }
      setValue('remove_video', false)
    }
    setValue('video', file ?? undefined, { shouldDirty: true, shouldValidate: true })
  }

  function onDropZone(
    event: DragEvent,
    kind: 'cover' | 'video',
  ) {
    event.preventDefault()
    event.stopPropagation()
    if (disabled) return
    if (kind === 'cover') setCoverDrag(false)
    else setVideoDrag(false)
    const file = event.dataTransfer.files?.[0] ?? null
    if (!file) return
    if (kind === 'cover') applyCoverFile(file)
    else applyVideoFile(file)
  }

  function chipKeyNav<T extends string>(
    event: KeyboardEvent,
    options: T[],
    current: T,
    onSelect: (value: T) => void,
  ) {
    const idx = Math.max(0, options.indexOf(current))
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault()
      onSelect(options[Math.min(options.length - 1, idx + 1)]!)
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault()
      onSelect(options[Math.max(0, idx - 1)]!)
    } else if (event.key === 'Home') {
      event.preventDefault()
      onSelect(options[0]!)
    } else if (event.key === 'End') {
      event.preventDefault()
      onSelect(options[options.length - 1]!)
    }
  }

  const categoryIds = categories.map((c) => String(c.id))

  return (
    <div className="space-y-6">
      <div className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
        <label>
          Website
          <input type="text" tabIndex={-1} autoComplete="off" {...register('website')} />
        </label>
      </div>

      <FormCard title="Tarifin adı ve anlatımı">
        <div>
          <div className="mb-1 flex items-center justify-between gap-2">
            <label className={`${recipeLabelClass} mb-0`} htmlFor="title">
              Tarif adı
            </label>
            <VoiceMicButton
              label="Tarif adını sesle yaz"
              mode="append"
              disabled={disabled}
              maxLength={120}
              getValue={() => getValues('title') ?? ''}
              setValue={(text) =>
                setValue('title', text, { shouldDirty: true, shouldValidate: true })
              }
            />
          </div>
          <input
            id="title"
            className={recipeFieldClass}
            {...register('title')}
            disabled={disabled}
            aria-invalid={Boolean(typedErrors.title)}
            aria-describedby={typedErrors.title ? 'title-error' : undefined}
          />
          <div className="mt-1 flex justify-between gap-2 text-xs text-ink-muted">
            <span />
            <span>{titleValue.length}/120</span>
          </div>
          <FieldError id="title-error" message={typedErrors.title?.message} />
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between gap-2">
            <label className={`${recipeLabelClass} mb-0`} htmlFor="description">
              Kısa açıklama
            </label>
            <VoiceMicButton
              label="Açıklamayı sesle yaz"
              mode="append"
              disabled={disabled}
              maxLength={1000}
              getValue={() => getValues('description') ?? ''}
              setValue={(text) =>
                setValue('description', text, {
                  shouldDirty: true,
                  shouldValidate: true,
                })
              }
            />
          </div>
          <textarea
            id="description"
            rows={3}
            className={`${recipeFieldClass} resize-none`}
            {...register('description')}
            disabled={disabled}
            aria-invalid={Boolean(typedErrors.description)}
            aria-describedby={typedErrors.description ? 'description-error' : undefined}
          />
          <div className="mt-1 flex justify-end text-xs text-ink-muted">
            <span>{descriptionValue.length}/1000</span>
          </div>
          <FieldError id="description-error" message={typedErrors.description?.message} />
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between gap-2">
            <label className={`${recipeLabelClass} mb-0`} htmlFor="author_name">
              Paylaşan
            </label>
            <VoiceMicButton
              label="Paylaşan adını sesle yaz"
              mode="append"
              disabled={disabled}
              maxLength={40}
              getValue={() => getValues('author_name') ?? ''}
              setValue={(text) =>
                setValue('author_name', text, {
                  shouldDirty: true,
                  shouldValidate: true,
                })
              }
            />
          </div>
          <input
            id="author_name"
            className={recipeFieldClass}
            {...register('author_name')}
            disabled={disabled}
            aria-invalid={Boolean(typedErrors.author_name)}
            aria-describedby={typedErrors.author_name ? 'author-error' : undefined}
          />
          <FieldError id="author-error" message={typedErrors.author_name?.message} />
        </div>

        <div>
          <p className={`${recipeLabelClass} scroll-mt-24`} id="category-label">
            Kategori
          </p>
          <div
            role="radiogroup"
            aria-labelledby="category-label"
            className="flex flex-wrap gap-2"
          >
            {categoriesLoading ? (
              <p className="text-sm text-ink-muted">Kategoriler yükleniyor…</p>
            ) : (
              categories.map((cat) => {
                const selected = categoryId === String(cat.id)
                const theme = getCategoryTheme(cat.slug, cat.id, cat.name)
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={disabled}
                    onClick={() =>
                      setValue('category_id', String(cat.id), {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                    }
                    onKeyDown={(e) =>
                      chipKeyNav(e, categoryIds, categoryId || categoryIds[0] || '', (v) =>
                        setValue('category_id', v, {
                          shouldDirty: true,
                          shouldValidate: true,
                        }),
                      )
                    }
                    className={[
                      'inline-flex min-h-11 items-center rounded-full px-[18px] py-[10px] font-extrabold text-ink',
                      'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato',
                      categoryBgClass(theme.bg),
                      selected ? 'shadow-[inset_0_0_0_3px_#4A2A2F]' : '',
                    ].join(' ')}
                  >
                    {cat.name}
                  </button>
                )
              })
            )}
          </div>
          <input type="hidden" {...register('category_id')} />
          <FieldError message={typedErrors.category_id?.message} />
        </div>

        <div>
          <p className={recipeLabelClass} id="difficulty-label">
            Zorluk
          </p>
          <div
            role="radiogroup"
            aria-labelledby="difficulty-label"
            className="flex flex-wrap gap-2"
          >
            {DIFFICULTY_OPTIONS.map((opt) => {
              const selected = difficulty === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={disabled}
                  onClick={() =>
                    setValue('difficulty', opt.value, {
                      shouldDirty: true,
                      shouldValidate: true,
                    })
                  }
                  onKeyDown={(e) =>
                    chipKeyNav(
                      e,
                      DIFFICULTY_OPTIONS.map((o) => o.value),
                      difficulty,
                      (v) =>
                        setValue('difficulty', v, {
                          shouldDirty: true,
                          shouldValidate: true,
                        }),
                    )
                  }
                  className={[
                    'inline-flex min-h-11 items-center rounded-full px-[18px] py-[10px] font-extrabold text-ink',
                    'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato',
                    opt.tone,
                    selected ? 'shadow-[inset_0_0_0_3px_#4A2A2F]' : '',
                  ].join(' ')}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>
          <input type="hidden" {...register('difficulty')} />
          <FieldError message={typedErrors.difficulty?.message} />
        </div>

        <div className="flex flex-wrap gap-4">
          <div className="min-w-[8rem] flex-1">
            <label className={recipeLabelClass} htmlFor="prep_minutes">
              Hazırlık (dk)
            </label>
            <input
              id="prep_minutes"
              type="number"
              min={0}
              max={1440}
              className={recipeFieldClass}
              {...register('prep_minutes')}
              disabled={disabled}
            />
            <FieldError message={typedErrors.prep_minutes?.message} />
          </div>
          <div className="min-w-[8rem] flex-1">
            <label className={recipeLabelClass} htmlFor="cook_minutes">
              Pişirme (dk)
            </label>
            <input
              id="cook_minutes"
              type="number"
              min={0}
              max={1440}
              className={recipeFieldClass}
              {...register('cook_minutes')}
              disabled={disabled}
            />
            <FieldError message={typedErrors.cook_minutes?.message} />
          </div>
          <div className="min-w-[8rem] flex-1">
            <label className={recipeLabelClass} htmlFor="servings">
              Porsiyon
            </label>
            <input
              id="servings"
              type="number"
              min={1}
              max={100}
              className={recipeFieldClass}
              {...register('servings')}
              disabled={disabled}
            />
            <FieldError message={typedErrors.servings?.message} />
          </div>
        </div>
      </FormCard>

      <FormCard title="Fotoğraf ve video">
        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
          <div id="cover-field" className="scroll-mt-24">
            <p className={recipeLabelClass}>
              Kapak fotoğrafı
              {mode === 'create' ? (
                <span className="ml-1 font-extrabold text-berry">*</span>
              ) : null}
            </p>
            <p className={mediaHintClass}>
              {mode === 'create'
                ? 'Zorunlu — paylaşmadan önce bir kapak seçmelisin.'
                : 'Tarifin kapak görseli.'}
            </p>
            <Controller
              name="cover"
              control={control}
              render={({ field: { name, ref } }) => (
                <>
                  <input
                    id="cover"
                    name={name}
                    ref={(el) => {
                      coverInputRef.current = el
                      ref(el)
                    }}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                    disabled={disabled}
                    className="sr-only"
                    aria-invalid={Boolean(typedErrors.cover)}
                    aria-describedby={
                      typedErrors.cover ? 'cover-error' : undefined
                    }
                    onChange={(e) => {
                      const file = e.target.files?.[0] ?? null
                      applyCoverFile(file, e.target)
                    }}
                  />
                  <div
                    onDragEnter={(e) => {
                      e.preventDefault()
                      if (!disabled) setCoverDrag(true)
                    }}
                    onDragOver={(e) => e.preventDefault()}
                    onDragLeave={() => setCoverDrag(false)}
                    onDrop={(e) => onDropZone(e, 'cover')}
                    className={[
                      mediaDropzoneClass,
                      typedErrors.cover
                        ? 'border-berry bg-berry/5'
                        : coverDrag
                          ? 'border-tomato bg-peach/40'
                          : 'border-line',
                    ].join(' ')}
                  >
                    {displayCover ? (
                      <div className="flex h-full w-full flex-col items-center justify-between gap-3">
                        <div className={`${mediaPreviewFrameClass} overflow-hidden`}>
                          <div
                            className={[
                              'absolute left-1/2 top-1/2',
                              coverSwapped
                                ? 'h-[75%] w-[133.333%]'
                                : 'h-full w-full',
                            ].join(' ')}
                            style={{
                              transform: `translate(-50%, -50%) rotate(${coverRotate}deg)`,
                              transformOrigin: 'center center',
                            }}
                          >
                            <ZoomableImage
                              src={displayCover}
                              alt="Kapak önizleme"
                              title={formTitle}
                              caption={`${formTitle} kapak fotoğrafı`}
                              className="absolute inset-0 h-full w-full"
                              imgClassName="h-full w-full object-cover"
                            />
                          </div>
                        </div>
                        <div className="flex flex-wrap justify-center gap-2">
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() => coverInputRef.current?.click()}
                            className="inline-flex min-h-11 items-center rounded-full bg-paper px-4 py-2 text-sm font-extrabold text-ink shadow-candy"
                          >
                            Değiştir
                          </button>
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={bumpCoverRotate}
                            aria-label="Kapağı 90 derece saat yönünde döndür"
                            className="inline-flex min-h-11 items-center rounded-full bg-paper px-4 py-2 text-sm font-extrabold text-ink shadow-candy focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
                          >
                            ↻ Döndür
                          </button>
                          {mode === 'edit' && cover instanceof File ? (
                            <button
                              type="button"
                              disabled={disabled}
                              onClick={() => {
                                setValue('cover', undefined, { shouldDirty: true })
                                setValue('cover_rotate', 0, { shouldDirty: true })
                                if (coverInputRef.current) coverInputRef.current.value = ''
                              }}
                              className="inline-flex min-h-11 items-center rounded-full bg-bubblegum px-4 py-2 text-sm font-extrabold text-ink"
                            >
                              Kaldır
                            </button>
                          ) : null}
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => coverInputRef.current?.click()}
                        className="flex h-full w-full flex-col items-center justify-center space-y-1 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
                      >
                        <p className="font-display text-xl font-semibold text-ink">
                          Kapak fotoğrafı seç
                        </p>
                        <p className="text-sm text-ink-muted">
                          jpeg, png, webp · en fazla 5 MB
                          {mode === 'create' ? ' · zorunlu' : ''}
                        </p>
                      </button>
                    )}
                  </div>
                </>
              )}
            />
            <FieldError id="cover-error" message={typedErrors.cover?.message} />
          </div>

          <div id="video-field" className="scroll-mt-24">
            <p className={recipeLabelClass}>Video</p>
            <p className={mediaHintClass}>
              İsteğe bağlı — tarifine video ekleyebilirsin.
            </p>
            <Controller
              name="video"
              control={control}
              render={({ field: { name, ref } }) => (
                <>
                  <input
                    id="video"
                    name={name}
                    ref={(el) => {
                      videoInputRef.current = el
                      ref(el)
                    }}
                    type="file"
                    accept="video/mp4,video/webm,.mp4,.webm"
                    disabled={disabled}
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0] ?? null
                      applyVideoFile(file, e.target)
                    }}
                  />
                  <div
                    onDragEnter={(e) => {
                      e.preventDefault()
                      if (!disabled) setVideoDrag(true)
                    }}
                    onDragOver={(e) => e.preventDefault()}
                    onDragLeave={() => setVideoDrag(false)}
                    onDrop={(e) => onDropZone(e, 'video')}
                    className={[
                      mediaDropzoneClass,
                      videoDrag
                        ? 'border-tomato bg-peach/40'
                        : 'border-line',
                    ].join(' ')}
                  >
                    {video instanceof File ? (
                      <div className="flex h-full w-full flex-col items-center justify-between gap-3">
                        <div
                          className={`${mediaPreviewFrameClass} flex flex-col items-center justify-center gap-2 px-3`}
                        >
                          <Film className="size-10 text-ink-muted" aria-hidden />
                          <p className="line-clamp-2 break-all text-sm font-extrabold text-ink">
                            {video.name}
                          </p>
                          <p className="text-sm text-ink-muted">
                            {formatBytes(video.size)}
                          </p>
                        </div>
                        <div className="flex flex-wrap justify-center gap-2">
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() => videoInputRef.current?.click()}
                            className="inline-flex min-h-11 items-center rounded-full bg-paper px-4 py-2 text-sm font-extrabold text-ink shadow-candy"
                          >
                            Değiştir
                          </button>
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() => {
                              setValue('video', undefined, { shouldDirty: true })
                              if (videoInputRef.current) videoInputRef.current.value = ''
                            }}
                            className="inline-flex min-h-11 items-center gap-1 rounded-full bg-bubblegum px-4 py-2 text-sm font-extrabold text-ink"
                          >
                            <X className="size-4" aria-hidden />
                            Kaldır
                          </button>
                        </div>
                      </div>
                    ) : showExistingVideo && existingVideoUrl ? (
                      <div className="flex h-full w-full flex-col items-center justify-between gap-3">
                        <div className={mediaPreviewFrameClass}>
                          <video
                            className="absolute inset-0 h-full w-full bg-ink object-cover"
                            controls
                            playsInline
                            preload="metadata"
                            src={existingVideoUrl}
                          >
                            Tarayıcınız video oynatmayı desteklemiyor.
                          </video>
                        </div>
                        <div className="flex flex-wrap justify-center gap-2">
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() => videoInputRef.current?.click()}
                            className="inline-flex min-h-11 items-center rounded-full bg-paper px-4 py-2 text-sm font-extrabold text-ink shadow-candy"
                          >
                            Değiştir
                          </button>
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() => {
                              setValue('remove_video', true, { shouldDirty: true })
                              setValue('video', undefined)
                            }}
                            className="inline-flex min-h-11 items-center rounded-full border-2 border-berry px-4 py-2 text-sm font-extrabold text-berry"
                          >
                            Videoyu kaldır
                          </button>
                        </div>
                      </div>
                    ) : removeVideo ? (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-3">
                        <p className="font-extrabold text-berry">
                          Kayıt sonrası mevcut video silinecek.
                        </p>
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() =>
                            setValue('remove_video', false, { shouldDirty: true })
                          }
                          className="inline-flex min-h-11 items-center rounded-full bg-paper px-4 py-2 text-sm font-extrabold text-ink shadow-candy"
                        >
                          Videoyu tut (geri al)
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => videoInputRef.current?.click()}
                        className="flex h-full w-full flex-col items-center justify-center space-y-1 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
                      >
                        <p className="font-display text-xl font-semibold text-ink">
                          Video seç
                        </p>
                        <p className="text-sm text-ink-muted">
                          mp4, webm · en fazla 100 MB
                        </p>
                      </button>
                    )}
                  </div>
                </>
              )}
            />
            <FieldError message={typedErrors.video?.message} />
          </div>
        </div>
      </FormCard>

      <FormCard title="Malzemeler">
        <div id="ingredients-field" className="scroll-mt-24">
        <ul className="space-y-3">
          {ingredientsArray.fields.map((field, index) => (
            <li key={field.id} className="flex flex-wrap items-center gap-2">
              <span
                className="flex size-[34px] shrink-0 items-center justify-center rounded-full bg-butter text-sm font-extrabold text-ink"
                aria-hidden
              >
                {index + 1}
              </span>
              <input
                className={`${recipeFieldClass} min-w-[12rem] flex-1`}
                placeholder={`Malzeme ${index + 1}`}
                aria-label={`Malzeme ${index + 1}`}
                {...register(`ingredients.${index}.value`)}
                disabled={disabled}
              />
              <div className="flex shrink-0 gap-1">
                <VoiceMicButton
                  label={`Malzeme ${index + 1} için sesle yaz`}
                  mode="append"
                  disabled={disabled}
                  maxLength={200}
                  getValue={() => getValues(`ingredients.${index}.value`) ?? ''}
                  setValue={(text) =>
                    setValue(`ingredients.${index}.value`, text, {
                      shouldDirty: true,
                      shouldValidate: true,
                    })
                  }
                />
                <button
                  type="button"
                  aria-label={`Malzeme ${index + 1}'i yukarı taşı`}
                  disabled={disabled || index === 0}
                  onClick={() => moveItem('ingredients', index, -1)}
                  className="inline-flex size-11 items-center justify-center rounded-full bg-cream text-ink disabled:opacity-40"
                >
                  <ArrowUp className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label={`Malzeme ${index + 1}'i aşağı taşı`}
                  disabled={disabled || index === ingredientsArray.fields.length - 1}
                  onClick={() => moveItem('ingredients', index, 1)}
                  className="inline-flex size-11 items-center justify-center rounded-full bg-cream text-ink disabled:opacity-40"
                >
                  <ArrowDown className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label={`Malzeme ${index + 1}'yi sil`}
                  disabled={disabled || ingredientsArray.fields.length <= 1}
                  onClick={() => ingredientsArray.remove(index)}
                  className="inline-flex size-11 items-center justify-center rounded-full bg-bubblegum text-ink disabled:opacity-40"
                >
                  <X className="size-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
        <FieldError
          message={
            typedErrors.ingredients?.message ??
            typedErrors.ingredients?.root?.message
          }
        />
        <button
          type="button"
          disabled={disabled || ingredientsArray.fields.length >= 50}
          onClick={() => ingredientsArray.append({ value: '' })}
          className="inline-flex min-h-11 items-center gap-1 rounded-full bg-butter px-[18px] py-[10px] text-sm font-extrabold text-ink disabled:opacity-40"
        >
          <Plus className="size-4" />
          Malzeme ekle
        </button>
        </div>
      </FormCard>

      <FormCard title="Yapılışı">
        <div id="steps-field" className="scroll-mt-24">
        <ul className="space-y-3">
          {stepsArray.fields.map((field, index) => (
            <li key={field.id} className="flex flex-wrap items-start gap-2">
              <span
                className="mt-1 flex size-[34px] shrink-0 items-center justify-center rounded-full bg-butter text-sm font-extrabold text-ink"
                aria-hidden
              >
                {index + 1}
              </span>
              <textarea
                rows={2}
                className={`${recipeFieldClass} min-w-[12rem] flex-1 resize-y`}
                placeholder={`Adım ${index + 1}`}
                aria-label={`Adım ${index + 1}`}
                {...register(`steps.${index}.value`)}
                disabled={disabled}
              />
              <div className="flex shrink-0 flex-col gap-1">
                <VoiceMicButton
                  label={`Adım ${index + 1} için sesle yaz`}
                  mode="append"
                  disabled={disabled}
                  maxLength={2000}
                  getValue={() => getValues(`steps.${index}.value`) ?? ''}
                  setValue={(text) =>
                    setValue(`steps.${index}.value`, text, {
                      shouldDirty: true,
                      shouldValidate: true,
                    })
                  }
                />
                <button
                  type="button"
                  aria-label={`Adım ${index + 1}'i yukarı taşı`}
                  disabled={disabled || index === 0}
                  onClick={() => moveItem('steps', index, -1)}
                  className="inline-flex size-11 items-center justify-center rounded-full bg-cream text-ink disabled:opacity-40"
                >
                  <ArrowUp className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label={`Adım ${index + 1}'i aşağı taşı`}
                  disabled={disabled || index === stepsArray.fields.length - 1}
                  onClick={() => moveItem('steps', index, 1)}
                  className="inline-flex size-11 items-center justify-center rounded-full bg-cream text-ink disabled:opacity-40"
                >
                  <ArrowDown className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label={`Adım ${index + 1}'i sil`}
                  disabled={disabled || stepsArray.fields.length <= 1}
                  onClick={() => stepsArray.remove(index)}
                  className="inline-flex size-11 items-center justify-center rounded-full bg-bubblegum text-ink disabled:opacity-40"
                >
                  <X className="size-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
        <FieldError
          message={typedErrors.steps?.message ?? typedErrors.steps?.root?.message}
        />
        <button
          type="button"
          disabled={disabled || stepsArray.fields.length >= 50}
          onClick={() => stepsArray.append({ value: '' })}
          className="inline-flex min-h-11 items-center gap-1 rounded-full bg-butter px-[18px] py-[10px] text-sm font-extrabold text-ink disabled:opacity-40"
        >
          <Plus className="size-4" />
          Adım ekle
        </button>
        </div>
      </FormCard>
    </div>
  )
}
