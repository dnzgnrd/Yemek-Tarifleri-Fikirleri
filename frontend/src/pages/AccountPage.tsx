import { zodResolver } from '@hookform/resolvers/zod'
import { Helmet } from 'react-helmet-async'
import { useForm } from 'react-hook-form'
import { Navigate, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { useAuth } from '@/hooks/useAuth'
import { ApiRequestError } from '@/lib/api'

const deleteSchema = z.object({
  password: z.string().min(1, 'Şifreni gir'),
  confirm: z.boolean().refine((v) => v === true, {
    message: 'Silmeyi onaylamalısın',
  }),
})

type DeleteValues = z.infer<typeof deleteSchema>

export function AccountPage() {
  const { user, isLoading, deleteAccount } = useAuth()
  const navigate = useNavigate()

  const deleteForm = useForm<DeleteValues>({
    resolver: zodResolver(deleteSchema),
    defaultValues: { password: '', confirm: false },
  })

  if (isLoading) {
    return <p className="text-ink-muted">Yükleniyor…</p>
  }

  if (!user) {
    return <Navigate to="/giris" replace state={{ from: '/hesabim' }} />
  }

  async function onDelete(values: DeleteValues) {
    try {
      await deleteAccount.mutateAsync(values.password)
      navigate('/', { replace: true })
    } catch (err) {
      const message =
        err instanceof ApiRequestError
          ? err.message
          : 'Hesap silinemedi. Şifreni kontrol et.'
      deleteForm.setError('root', { message })
    }
  }

  return (
    <article className="mx-auto max-w-lg space-y-8 pb-10">
      <Helmet>
        <title>Hesabım | Tarifler</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>

      <header className="space-y-2">
        <h1 className="font-display text-[clamp(28px,5vw,40px)] font-semibold text-ink">
          Hesabım
        </h1>
        <p className="text-sm text-ink-muted">
          Giriş yaptın:{' '}
          <span className="font-extrabold text-ink">{user.username}</span>
          {user.email ? (
            <>
              {' '}
              · <span className="text-ink">{user.email}</span>
            </>
          ) : null}
        </p>
      </header>

      <section className="space-y-4 rounded-[28px] border border-berry/30 bg-paper p-5 shadow-candy sm:p-6">
        <header className="space-y-1">
          <h2 className="font-display text-xl font-semibold text-berry">
            Hesabı sil
          </h2>
          <p className="text-sm text-ink-muted">
            Hesabın, oturumların ve paylaştığın tüm tarifler (kapak/video dahil)
            kalıcı olarak silinir. Bu işlem geri alınamaz.
          </p>
        </header>

        <form
          className="space-y-4"
          onSubmit={deleteForm.handleSubmit(onDelete)}
          noValidate
        >
          <div className="space-y-1">
            <label
              htmlFor="delete-password"
              className="text-sm font-extrabold text-ink"
            >
              Şifreni onayla
            </label>
            <input
              id="delete-password"
              type="password"
              autoComplete="current-password"
              className="min-h-11 w-full rounded-2xl border border-line bg-cream px-3 text-ink focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-berry"
              {...deleteForm.register('password')}
            />
            {deleteForm.formState.errors.password && (
              <p className="text-sm text-berry" role="alert">
                {deleteForm.formState.errors.password.message}
              </p>
            )}
          </div>

          <label className="flex items-start gap-2 text-sm text-ink">
            <input
              type="checkbox"
              className="mt-1 size-4 accent-berry"
              {...deleteForm.register('confirm')}
            />
            <span>
              Anlıyorum: tariflerim ve hesabım kalıcı olarak silinecek.
            </span>
          </label>
          {deleteForm.formState.errors.confirm && (
            <p className="text-sm text-berry" role="alert">
              {deleteForm.formState.errors.confirm.message}
            </p>
          )}

          {deleteForm.formState.errors.root && (
            <p className="text-sm font-bold text-berry" role="alert">
              {deleteForm.formState.errors.root.message}
            </p>
          )}

          <button
            type="submit"
            disabled={deleteAccount.isPending}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-berry px-5 text-sm font-extrabold text-paper hover:opacity-90 disabled:opacity-60 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-berry sm:w-auto"
          >
            {deleteAccount.isPending ? 'Siliniyor…' : 'Hesabımı kalıcı sil'}
          </button>
        </form>
      </section>
    </article>
  )
}
