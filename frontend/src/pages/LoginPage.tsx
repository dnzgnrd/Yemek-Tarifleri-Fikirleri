import { zodResolver } from '@hookform/resolvers/zod'
import { Helmet } from 'react-helmet-async'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { useAuth } from '@/hooks/useAuth'
import { ApiRequestError } from '@/lib/api'

const schema = z.object({
  username: z.string().min(1, 'Kullanıcı adı gerekli'),
  password: z.string().min(1, 'Şifre gerekli'),
  website: z.string().optional(),
})

type FormValues = z.infer<typeof schema>

export function LoginPage() {
  const { user, isLoading, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from =
    (location.state as { from?: string } | null)?.from ?? '/tariflerim'

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { username: '', password: '', website: '' },
  })

  if (!isLoading && user) {
    return <Navigate to={from} replace />
  }

  async function onSubmit(values: FormValues) {
    try {
      await login.mutateAsync({
        username: values.username,
        password: values.password,
      })
      navigate(from, { replace: true })
    } catch (err) {
      const message =
        err instanceof ApiRequestError
          ? err.message
          : 'Giriş başarısız.'
      form.setError('root', { message })
    }
  }

  return (
    <article className="mx-auto max-w-md space-y-6 pb-10">
      <Helmet>
        <title>Giriş | Tarifler</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <header className="space-y-2">
        <h1 className="font-display text-[clamp(28px,5vw,36px)] font-semibold text-ink">
          Giriş yap
        </h1>
        <p className="text-sm text-ink-muted">
          Tarif eklemek ve kendi tariflerini yönetmek için giriş yap.
        </p>
      </header>

      <form
        className="space-y-4 rounded-[28px] bg-paper p-5 shadow-candy sm:p-6"
        onSubmit={form.handleSubmit(onSubmit)}
        noValidate
      >
        <div className="hidden" aria-hidden="true">
          <label htmlFor="login-website">Website</label>
          <input
            id="login-website"
            tabIndex={-1}
            autoComplete="off"
            {...form.register('website')}
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="login-username" className="text-sm font-extrabold text-ink">
            Kullanıcı adı
          </label>
          <input
            id="login-username"
            autoComplete="username"
            className="min-h-11 w-full rounded-2xl border border-line bg-cream px-3 text-ink focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
            {...form.register('username')}
          />
          {form.formState.errors.username && (
            <p className="text-sm text-tomato" role="alert">
              {form.formState.errors.username.message}
            </p>
          )}
        </div>

        <div className="space-y-1">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <label htmlFor="login-password" className="text-sm font-extrabold text-ink">
              Şifre
            </label>
            <Link
              to="/sifremi-unuttum"
              className="text-xs font-extrabold text-tomato underline underline-offset-2"
            >
              Şifremi unuttum
            </Link>
          </div>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            className="min-h-11 w-full rounded-2xl border border-line bg-cream px-3 text-ink focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
            {...form.register('password')}
          />
          {form.formState.errors.password && (
            <p className="text-sm text-tomato" role="alert">
              {form.formState.errors.password.message}
            </p>
          )}
        </div>

        {form.formState.errors.root && (
          <p className="text-sm font-bold text-tomato" role="alert">
            {form.formState.errors.root.message}
          </p>
        )}

        <button
          type="submit"
          disabled={login.isPending}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-tomato px-5 text-sm font-extrabold text-paper shadow-btn-primary hover:bg-tomato-dark disabled:opacity-60 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
        >
          {login.isPending ? 'Giriş yapılıyor…' : 'Giriş yap'}
        </button>
      </form>

      <p className="text-center text-sm text-ink-muted">
        Hesabın yok mu?{' '}
        <Link
          to="/kayit"
          state={{ from }}
          className="font-extrabold text-tomato underline underline-offset-2"
        >
          Kayıt ol
        </Link>
      </p>
    </article>
  )
}
