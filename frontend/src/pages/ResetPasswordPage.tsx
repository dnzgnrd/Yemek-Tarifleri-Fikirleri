import { zodResolver } from '@hookform/resolvers/zod'
import { Helmet } from 'react-helmet-async'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { z } from 'zod'
import { useAuth } from '@/hooks/useAuth'
import { ApiRequestError } from '@/lib/api'

const schema = z
  .object({
    password: z.string().min(8, 'Şifre en az 8 karakter olmalı').max(128),
    password2: z.string().min(1, 'Şifreyi tekrar gir'),
    website: z.string().optional(),
  })
  .refine((v) => v.password === v.password2, {
    message: 'Şifreler eşleşmiyor',
    path: ['password2'],
  })

type FormValues = z.infer<typeof schema>

export function ResetPasswordPage() {
  const { resetPassword } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const token = params.get('token')?.trim() ?? ''

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { password: '', password2: '', website: '' },
  })

  if (token.length < 32) {
    return (
      <article className="mx-auto max-w-md space-y-4 pb-10">
        <Helmet>
          <title>Şifre sıfırla | Tarifler</title>
          <meta name="robots" content="noindex, nofollow" />
        </Helmet>
        <h1 className="font-display text-[clamp(28px,5vw,36px)] font-semibold text-ink">
          Geçersiz bağlantı
        </h1>
        <p className="text-sm text-ink-muted">
          Bu sıfırlama bağlantısı eksik veya hatalı. Yeni bir bağlantı iste.
        </p>
        <Link
          to="/sifremi-unuttum"
          className="inline-flex font-extrabold text-tomato underline underline-offset-2"
        >
          Şifremi unuttum
        </Link>
      </article>
    )
  }

  async function onSubmit(values: FormValues) {
    try {
      await resetPassword.mutateAsync({
        token,
        password: values.password,
      })
      navigate('/tariflerim', { replace: true })
    } catch (err) {
      if (err instanceof ApiRequestError && err.fieldErrors) {
        for (const [key, msg] of Object.entries(err.fieldErrors)) {
          if (key === 'password' || key === 'token') {
            form.setError(key === 'token' ? 'root' : 'password', {
              message: msg,
            })
          } else {
            form.setError('root', { message: msg })
          }
        }
        return
      }
      form.setError('root', {
        message:
          err instanceof ApiRequestError
            ? err.message
            : 'Şifre sıfırlanamadı.',
      })
    }
  }

  return (
    <article className="mx-auto max-w-md space-y-6 pb-10">
      <Helmet>
        <title>Yeni şifre | Tarifler</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <header className="space-y-2">
        <h1 className="font-display text-[clamp(28px,5vw,36px)] font-semibold text-ink">
          Yeni şifre belirle
        </h1>
        <p className="text-sm text-ink-muted">
          En az 8 karakter. Başarılı olunca otomatik giriş yapılır.
        </p>
      </header>

      <form
        className="space-y-4 rounded-[28px] bg-paper p-5 shadow-candy sm:p-6"
        onSubmit={form.handleSubmit(onSubmit)}
        noValidate
      >
        <div className="hidden" aria-hidden="true">
          <label htmlFor="reset-website">Website</label>
          <input
            id="reset-website"
            tabIndex={-1}
            autoComplete="off"
            {...form.register('website')}
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="reset-password" className="text-sm font-extrabold text-ink">
            Yeni şifre
          </label>
          <input
            id="reset-password"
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
          <label
            htmlFor="reset-password2"
            className="text-sm font-extrabold text-ink"
          >
            Şifre tekrar
          </label>
          <input
            id="reset-password2"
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
          disabled={resetPassword.isPending}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-tomato px-5 text-sm font-extrabold text-paper shadow-btn-primary hover:bg-tomato-dark disabled:opacity-60 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
        >
          {resetPassword.isPending ? 'Kaydediliyor…' : 'Şifreyi kaydet'}
        </button>
      </form>
    </article>
  )
}
