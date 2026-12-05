import { Link, Outlet, useLocation } from 'react-router-dom'
import { FlashToast } from '@/components/FlashToast'
import { InstallPwaButton } from '@/components/InstallPwaButton'
import { PwaUpdateToast } from '@/components/PwaUpdateToast'
import { Donut } from '@/components/icons/FoodIcons'
import { useAuth } from '@/hooks/useAuth'

export function Layout() {
  const { pathname } = useLocation()
  const isHome = pathname === '/'
  const { user, logout, isLoading } = useAuth()

  return (
    <div
      className={[
        'flex flex-col text-ink',
        // Ana sayfa: viewport’a kilitle (scroll yok). Diğer sayfalar: min yükseklik + kaydırılabilir.
        isHome
          ? 'h-[100vh] h-svh max-h-[100vh] max-h-svh overflow-hidden'
          : 'min-h-[100vh] min-h-svh',
      ].join(' ')}
    >
      <header className="shrink-0 border-b border-line/80 bg-cream/95 backdrop-blur-sm">
        <div className="mx-auto flex h-12 w-full max-w-6xl items-center justify-between gap-2 px-4 sm:h-14 sm:gap-3 sm:px-8">
          <Link
            to="/"
            className="flex min-h-10 items-center gap-2 font-display text-xl font-semibold tracking-tight text-ink sm:text-2xl focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
          >
            <Donut size={32} className="size-7 sm:size-8" />
            <span>Tarifler</span>
          </Link>

          <nav className="flex flex-wrap items-center gap-1.5 sm:gap-3">
            <InstallPwaButton />
            <Link
              to="/tarifler"
              className="inline-flex min-h-10 items-center rounded-full px-2.5 py-1.5 text-sm font-extrabold text-ink underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato sm:px-4"
            >
              Tüm Tarifler
            </Link>
            {!isLoading && user ? (
              <>
                <Link
                  to="/tariflerim"
                  className="inline-flex min-h-10 items-center rounded-full px-2.5 py-1.5 text-sm font-extrabold text-ink underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato sm:px-4"
                >
                  Tariflerim
                </Link>
                <Link
                  to="/tarif-ekle"
                  className="inline-flex min-h-10 items-center rounded-full bg-tomato px-3 py-1.5 text-sm font-extrabold text-paper shadow-btn-primary transition duration-150 ease-out motion-safe:active:translate-y-0.5 motion-safe:active:shadow-btn-primary-press hover:bg-tomato-dark focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato sm:px-5"
                >
                  + Tarif Ekle
                </Link>
                <button
                  type="button"
                  onClick={() => logout.mutate()}
                  className="inline-flex min-h-10 items-center rounded-full px-2.5 py-1.5 text-sm font-extrabold text-ink-muted underline-offset-2 hover:text-ink hover:underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato sm:px-3"
                >
                  Çıkış
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/giris"
                  className="inline-flex min-h-10 items-center rounded-full px-2.5 py-1.5 text-sm font-extrabold text-ink underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato sm:px-4"
                >
                  Giriş
                </Link>
                <Link
                  to="/tarif-ekle"
                  className="inline-flex min-h-10 items-center rounded-full bg-tomato px-3 py-1.5 text-sm font-extrabold text-paper shadow-btn-primary transition duration-150 ease-out motion-safe:active:translate-y-0.5 motion-safe:active:shadow-btn-primary-press hover:bg-tomato-dark focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato sm:px-5"
                >
                  + Tarif Ekle
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main
        className={[
          'mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 sm:px-8',
          isHome ? 'min-h-0 overflow-hidden py-1 sm:py-2' : 'py-3 sm:py-4',
        ].join(' ')}
      >
        <Outlet />
      </main>
      <FlashToast />
      <PwaUpdateToast />

      <footer className="shrink-0 border-t border-line/80 bg-paper/80">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-1.5 px-4 py-2.5 sm:px-8 sm:py-3">
          <p className="font-body text-xs font-extrabold text-ink sm:text-sm">
            Tatlı bir mutfak defteri. Hep birlikte pişiriyoruz.
          </p>
          <nav
            aria-label="Yasal"
            className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-extrabold text-ink-muted sm:text-sm"
          >
            <Link
              to="/gizlilik"
              className="underline-offset-2 hover:text-ink hover:underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
            >
              Gizlilik
            </Link>
            <Link
              to="/kullanim-kosullari"
              className="underline-offset-2 hover:text-ink hover:underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
            >
              Kullanım koşulları
            </Link>
            <Link
              to="/iletisim"
              className="underline-offset-2 hover:text-ink hover:underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
            >
              İletişim
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  )
}
