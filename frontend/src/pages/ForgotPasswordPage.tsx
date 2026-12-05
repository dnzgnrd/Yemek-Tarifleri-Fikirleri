import { zodResolver } from '@hookform/resolvers/zod'
import { Helmet } from 'react-helmet-async'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { z } from 'zod'
import { useAuth } from '@/hooks/useAuth'
import { ApiRequestError } from '@/lib/api'

const schema = z.object({
  email: z.string().email('Geçerli bir e-posta gir').max(254),
  website: z.string().optional(),
})

type FormValues = z.infer<typeof schema>

export function ForgotPasswordPage() {
  const { forgotPassword } = useAuth()
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', website: '' },
  })

  async function onSubmit(values: FormValues) {
    try {
      const message = await forgotPassword.mutateAsync(values.email)
      form.reset({ email: '', website: '' })
      form.setError('root', { type: 'success', message })
    } catch (err) {
      const message =
        err instanceof ApiRequestError
          ? err.message
          : 'İstek gönderilemedi.'
      form.setError('root', { message })
    }
  }

  const rootError = form.formState.errors.root
  const isSuccess = rootError?.type === 'success'

  return (
    <article className="mx-auto max-w-md space-y-6 pb-10">
      <Helmet>
        <title>Şifremi unuttum | Tarifler</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <header className="space-y-2">
        <h1 className="font-display text-[clamp(28px,5vw,36px)] font-semibold text-ink">
          Şifremi unuttum
        </h1>
        <p className="text-sm text-ink-muted">
          Kayıtlı e-posta adresine sıfırlama bağlantısı gönderilir.
        </p>
      </header>

      <form
        className="space-y-4 rounded-[28px] bg-paper p-5 shadow-candy sm:p-6"
        onSubmit={form.handleSubmit(onSubmit)}
        noValidate
      >
        <div className="hidden" aria-hidden="true">
          <label htmlFor="forgot-website">Website</label>
          <input
            id="forgot-website"
            tabIndex={-1}
            autoComplete="off"
            {...form.register('website')}
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="forgot-email" className="text-sm font-extrabold text-ink">
            E-posta
          </label>
          <input
            id="forgot-email"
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

        {rootError && (
          <p
            className={`text-sm font-bold ${isSuccess ? 'text-ink' : 'text-tomato'}`}
            role={isSuccess ? 'status' : 'alert'}
          >
            {rootError.message}
          </p>
        )}

        <button
          type="submit"
          disabled={forgotPassword.isPending}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-tomato px-5 text-sm font-extrabold text-paper shadow-btn-primary hover:bg-tomato-dark disabled:opacity-60 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
        >
          {forgotPassword.isPending ? 'Gönderiliyor…' : 'Bağlantı gönder'}
        </button>
      </form>

      <p className="text-center text-sm text-ink-muted">
        <Link
          to="/giris"
          className="font-extrabold text-tomato underline underline-offset-2"
        >
          Girişe dön
        </Link>
      </p>
    </article>
  )
}
