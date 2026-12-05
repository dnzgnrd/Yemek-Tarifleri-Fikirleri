import { zodResolver } from '@hookform/resolvers/zod'
import { Helmet } from 'react-helmet-async'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { useAuth } from '@/hooks/useAuth'
import { ApiRequestError } from '@/lib/api'

const schema = z
  .object({
    username: z
      .string()
      .min(3, 'En az 3 karakter')
      .max(32, 'En fazla 32 karakter'),
    email: z.string().email('Geçerli bir e-posta gir').max(254),
    password: z.string().min(8, 'Şifre en az 8 karakter olmalı').max(128),
    password2: z.string().min(1, 'Şifreyi tekrar gir'),
    website: z.string().optional(),
  })
  .refine((v) => v.password === v.password2, {
    message: 'Şifreler eşleşmiyor',
    path: ['password2'],
  })

type FormValues = z.infer<typeof schema>

export function RegisterPage() {
  const { user, isLoading, register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from =
    (location.state as { from?: string } | null)?.from ?? '/tariflerim'

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      username: '',
      email: '',
      password: '',
      password2: '',
      website: '',
    },
  })

  if (!isLoading && user) {
    return <Navigate to={from} replace />
  }

  async function onSubmit(values: FormValues) {
    try {
      await register.mutateAsync({
        username: values.username,
        email: values.email,
        password: values.password,
      })
      navigate(from, { replace: true })
    } catch (err) {
      if (err instanceof ApiRequestError && err.fieldErrors) {
        for (const [key, msg] of Object.entries(err.fieldErrors)) {
          if (key === 'username' || key === 'password' || key === 'email') {
            form.setError(key, { message: msg })
          } else {
            form.setError('root', { message: msg })
          }
        }
        return
      }
      form.setError('root', {
        message: err instanceof ApiRequestError ? err.message : 'Kayıt başarısız.',
      })
    }
  }

  return (
    <article className="mx-auto max-w-md space-y-6 pb-10">
      <Helmet>
        <title>Kayıt ol | Tarifler</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <header className="space-y-2">
        <h1 className="font-display text-[clamp(28px,5vw,36px)] font-semibold text-ink">
          Kayıt ol
        </h1>
        <p className="text-sm text-ink-muted">
          Kullanıcı adı, e-posta ve şifre ile hesap oluştur. E-posta şifre
          sıfırlama için kullanılır.
        </p>
      </header>

      <form
        className="space-y-4 rounded-[28px] bg-paper p-5 shadow-candy sm:p-6"
        onSubmit={form.handleSubmit(onSubmit)}
        noValidate
      >
        <div className="hidden" aria-hidden="true">
          <label htmlFor="reg-website">Website</label>
          <input
            id="reg-website"
            tabIndex={-1}
            autoComplete="off"
            {...form.register('website')}
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="reg-username" className="text-sm font-extrabold text-ink">
            Kullanıcı adı
          </label>
          <input
            id="reg-username"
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
          <label htmlFor="reg-email" className="text-sm font-extrabold text-ink">
            E-posta
          </label>
          <input
            id="reg-email"
            type="email"
            autoComplete="email"
            className="min-h-11 w-full rounded-2xl border border-line bg-cream px-3 text-ink focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
            {...form.register('email')}
          />
          {form.formState.errors.email && (
            <p className="text-sm text-tomato" role="alert">
              {form.formState.errors.email.message}
            </p>
          )}
        </div>

        <div className="space-y-1">
          <label htmlFor="reg-password" className="text-sm font-extrabold text-ink">
            Şifre
          </label>
          <input
            id="reg-password"
            type="password"
            autoComplete="new-password"
            className="min-h-11 w-full rounded-2xl border border-line bg-cream px-3 text-ink focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
            {...form.register('password')}
          />
          {form.formState.errors.password && (
            <p className="text-sm text-tomato" role="alert">
              {form.formState.errors.password.message}
            </p>
          )}
        </div>

        <div className="space-y-1">
          <label htmlFor="reg-password2" className="text-sm font-extrabold text-ink">
            Şifre tekrar
          </label>
          <input
            id="reg-password2"
            type="password"
            autoComplete="new-password"
            className="min-h-11 w-full rounded-2xl border border-line bg-cream px-3 text-ink focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
            {...form.register('password2')}
          />
          {form.formState.errors.password2 && (
            <p className="text-sm text-tomato" role="alert">
              {form.formState.errors.password2.message}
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
          disabled={register.isPending}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-tomato px-5 text-sm font-extrabold text-paper shadow-btn-primary hover:bg-tomato-dark disabled:opacity-60 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
        >
          {register.isPending ? 'Kaydediliyor…' : 'Kayıt ol'}
        </button>
      </form>

      <p className="text-center text-sm text-ink-muted">
        Zaten hesabın var mı?{' '}
        <Link
          to="/giris"
          state={{ from }}
          className="font-extrabold text-tomato underline underline-offset-2"
        >
          Giriş yap
        </Link>
      </p>
    </article>
  )
}
