import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { VoiceMicButton } from '@/components/VoiceMicButton'
import { ApiRequestError } from '@/lib/api'
import {
  clearRememberedCommentAuthor,
  getRememberedCommentAuthor,
  setRememberedCommentAuthor,
} from '@/lib/commentAuthorStorage'
import {
  commentFormSchema,
  type CommentFormInput,
  type CommentFormValues,
} from '@/lib/commentFormSchema'
import { useCreateComment } from '@/hooks/useRecipeEngagement'

interface CommentFormProps {
  slug: string
  parentId?: number | null
  onSuccess?: () => void
  onCancel?: () => void
  submitLabel?: string
  /** Detay kartında tek satır (wrap) düzen */
  layout?: 'stack' | 'row'
}

export function CommentForm({
  slug,
  parentId = null,
  onSuccess,
  onCancel,
  submitLabel = 'Gönder',
  layout = 'stack',
}: CommentFormProps) {
  const createMutation = useCreateComment(slug)
  const [rememberName, setRememberName] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const form = useForm<CommentFormInput, unknown, CommentFormValues>({
    resolver: zodResolver(commentFormSchema),
    defaultValues: {
      author_name: '',
      body: '',
      website: '',
    },
  })

  const {
    register,
    handleSubmit,
    setError,
    reset,
    watch,
    setValue,
    getValues,
    formState: { errors },
  } = form

  const bodyValue = watch('body') ?? ''

  useEffect(() => {
    const saved = getRememberedCommentAuthor()
    if (saved) {
      setValue('author_name', saved)
      setRememberName(true)
    }
  }, [setValue])

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    try {
      await createMutation.mutateAsync({
        author_name: values.author_name.trim(),
        body: values.body.trim(),
        parent_id: parentId,
        website: values.website ?? '',
      })

      if (rememberName) {
        setRememberedCommentAuthor(values.author_name.trim())
      } else {
        clearRememberedCommentAuthor()
      }

      reset({
        author_name: rememberName ? values.author_name.trim() : '',
        body: '',
        website: '',
      })
      onSuccess?.()
    } catch (err) {
      if (err instanceof ApiRequestError) {
        if (err.status === 422 && err.fieldErrors) {
          for (const [key, message] of Object.entries(err.fieldErrors)) {
            if (key === 'author_name' || key === 'body' || key === 'website') {
              setError(key, { type: 'server', message })
            } else {
              setFormError(message)
            }
          }
        } else if (err.status === 429) {
          const seconds = err.retryAfter ?? 60
          setFormError(
            `Çok sık yorum yazıyorsun, ${seconds} saniye sonra tekrar dene`,
          )
        } else if (err.status === 0) {
          setFormError(err.message)
        } else {
          setFormError(err.message)
        }
      } else {
        setFormError('Yorum gönderilemedi')
      }
    }
  })

  const fieldClass =
    'w-full rounded-[18px] border-0 bg-cream px-4 py-3 text-base text-ink outline-none focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-0 focus-visible:outline-tomato'
  const busy = createMutation.isPending
  const isRow = layout === 'row' && !parentId

  return (
    <form
      onSubmit={onSubmit}
      className={isRow ? 'space-y-3' : 'space-y-3'}
      noValidate
    >
      <div className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
        <label>
          Website
          <input type="text" tabIndex={-1} autoComplete="off" {...register('website')} />
        </label>
      </div>

      <div
        className={
          isRow
            ? 'flex flex-wrap items-start gap-3'
            : 'space-y-3'
        }
      >
        <div className={isRow ? 'w-full sm:w-[200px] sm:shrink-0' : undefined}>
          <div className="mb-1 flex items-center justify-between gap-2">
            <label
              className="block text-[15px] font-extrabold text-ink"
              htmlFor={`author-${parentId ?? 'root'}`}
            >
              İsim
            </label>
            <VoiceMicButton
              label="İsmi sesle yaz"
              mode="append"
              disabled={busy}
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
            id={`author-${parentId ?? 'root'}`}
            className={fieldClass}
            disabled={busy}
            {...register('author_name')}
          />
          {errors.author_name ? (
            <p className="mt-1 text-sm text-berry">{errors.author_name.message}</p>
          ) : null}
        </div>

        <div className={isRow ? 'min-w-[12rem] flex-1' : undefined}>
          <div className="mb-1 flex items-center justify-between gap-2">
            <label
              className="block text-[15px] font-extrabold text-ink"
              htmlFor={`body-${parentId ?? 'root'}`}
            >
              Yorum
            </label>
            <VoiceMicButton
              label="Yorumu sesle yaz"
              mode="append"
              disabled={busy}
              maxLength={1000}
              getValue={() => getValues('body') ?? ''}
              setValue={(text) =>
                setValue('body', text, {
                  shouldDirty: true,
                  shouldValidate: true,
                })
              }
            />
          </div>
          <textarea
            id={`body-${parentId ?? 'root'}`}
            rows={parentId ? 3 : isRow ? 2 : 4}
            className={`${fieldClass} resize-y`}
            disabled={busy}
            {...register('body')}
          />
          <div className="mt-1 flex justify-between gap-2 text-xs text-ink-muted">
            <span>{Math.max(0, 1000 - bodyValue.length)} karakter kaldı</span>
          </div>
          {errors.body ? (
            <p className="mt-1 text-sm text-berry">{errors.body.message}</p>
          ) : null}
        </div>

        {isRow ? (
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:pt-7">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-tomato px-6 py-2.5 text-sm font-extrabold text-paper shadow-btn-primary hover:bg-tomato-dark focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato disabled:opacity-60"
            >
              {busy ? 'Gönderiliyor...' : submitLabel}
            </button>
          </div>
        ) : null}
      </div>

      <label className="flex items-start gap-2 text-sm text-ink">
        <input
          type="checkbox"
          className="mt-1 size-[18px] rounded border-[3px] border-[#E3A862]"
          checked={rememberName}
          disabled={busy}
          onChange={(e) => setRememberName(e.target.checked)}
        />
        <span>Adımı bu tarayıcıda hatırla (varsayılan kapalı)</span>
      </label>

      {formError ? (
        <div className="rounded-2xl border border-berry/30 bg-berry/5 p-2 text-sm text-ink" role="alert">
          <p>{formError}</p>
          {formError.includes('Ağ hatası') ? (
            <button
              type="button"
              className="mt-2 text-tomato underline"
              onClick={() => void onSubmit()}
            >
              Tekrar dene
            </button>
          ) : null}
        </div>
      ) : null}

      {!isRow ? (
        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-11 items-center rounded-full bg-tomato px-5 py-2 text-sm font-extrabold text-paper hover:bg-tomato-dark focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato disabled:opacity-60"
          >
            {busy ? 'Gönderiliyor...' : submitLabel}
          </button>
          {onCancel ? (
            <button
              type="button"
              disabled={busy}
              onClick={onCancel}
              className="inline-flex min-h-11 items-center rounded-full border border-line px-5 py-2 text-sm font-extrabold text-ink hover:bg-cream"
            >
              İptal
            </button>
          ) : null}
        </div>
      ) : null}
    </form>
  )
}
