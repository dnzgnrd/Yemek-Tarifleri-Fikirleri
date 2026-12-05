import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <section className="py-12 text-center">
      <h1 className="font-display text-3xl font-semibold text-ink">Sayfa bulunamadı</h1>
      <p className="mt-2 text-ink-muted">Aradığınız sayfa yok veya taşınmış olabilir.</p>
      <Link
        to="/"
        className="mt-6 inline-block rounded-md bg-tomato px-4 py-2 text-sm font-medium text-cream hover:bg-tomato-dark"
      >
        Ana sayfaya dön
      </Link>
    </section>
  )
}
