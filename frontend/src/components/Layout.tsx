import { Menu, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { BackButton } from '@/components/BackButton'
import { FlashToast } from '@/components/FlashToast'
import { InstallPwaButton } from '@/components/InstallPwaButton'
import { PwaUpdateToast } from '@/components/PwaUpdateToast'
import { Donut } from '@/components/icons/FoodIcons'
import { useAuth } from '@/hooks/useAuth'

function backFallback(pathname: string): string {
  // Tarif detay / düzenle: geçmiş yoksa listeye
  if (pathname.startsWith('/tarif/')) return '/tarifler'
  return '/'
}

const navLinkIdle =
  'inline-flex min-h-10 items-center rounded-full px-2.5 py-1.5 text-sm font-extrabold text-ink underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato sm:px-4'

const navLinkActive =
  'inline-flex min-h-10 items-center rounded-full bg-tomato/15 px-2.5 py-1.5 text-sm font-extrabold text-tomato ring-1 ring-inset ring-tomato/35 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato sm:px-4'

const menuRowIdle =
  'inline-flex min-h-11 w-full items-center rounded-full px-3 text-sm font-extrabold text-ink underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato'

const menuRowActive =
  'inline-flex min-h-11 w-full items-center rounded-full bg-tomato/15 px-3 text-sm font-extrabold text-tomato ring-1 ring-inset ring-tomato/35 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato'

const addRecipeClass =
  'inline-flex min-h-10 items-center rounded-full bg-tomato px-3 py-1.5 text-sm font-extrabold text-paper shadow-btn-primary transition duration-150 ease-out motion-safe:active:translate-y-0.5 motion-safe:active:shadow-btn-primary-press hover:bg-tomato-dark focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato sm:min-h-10 sm:px-5'

const addRecipeActiveClass =
  'inline-flex min-h-10 items-center rounded-full bg-tomato-dark px-3 py-1.5 text-sm font-extrabold text-paper shadow-btn-primary ring-2 ring-ink/20 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato sm:min-h-10 sm:px-5'

function navClass({ isActive }: { isActive: boolean }): string {
  return isActive ? navLinkActive : navLinkIdle
}

function menuClass({ isActive }: { isActive: boolean }): string {
  return isActive ? menuRowActive : menuRowIdle
}

export function Layout() {
  const { pathname } = useLocation()
  const isHome = pathname === '/'
  const { user, logout, isLoading } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuId = useId()
  const headerRef = useRef<HTMLElement>(null)

  useEffect(() => {
    setMenuOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!menuOpen) return

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setMenuOpen(false)
    }

    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node | null
      if (target && headerRef.current && !headerRef.current.contains(target)) {
        setMenuOpen(false)
      }
    }

    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [menuOpen])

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
      <header
        ref={headerRef}
        className="relative z-50 shrink-0 border-b border-line/80 bg-cream/95 backdrop-blur-sm"
      >
        <div className="mx-auto flex min-h-12 w-full max-w-6xl items-center justify-between gap-2 px-4 py-2 sm:min-h-14 sm:gap-3 sm:px-8">
          <Link
            to="/"
            className="group flex min-h-10 min-w-0 shrink items-center gap-2 font-display text-xl font-semibold tracking-tight text-ink sm:text-2xl focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
          >
            <span
              className={[
                'inline-flex size-7 shrink-0 origin-center sm:size-8',
                'motion-safe:animate-donut-bounce',
                'motion-safe:group-focus-visible:animate-donut-spin',
                'motion-safe:group-active:animate-donut-spin',
                '[@media(hover:hover)]:motion-safe:group-hover:animate-donut-spin',
              ].join(' ')}
            >
              <Donut size={32} className="size-full" />
            </span>
            <span className="truncate">Tarifler</span>
          </Link>

          {/* Mobil: + Tarif Ekle + ☰ */}
          <div className="flex shrink-0 items-center gap-1.5 sm:hidden">
            <NavLink
              to="/tarif-ekle"
              className={({ isActive }) =>
                isActive ? addRecipeActiveClass : addRecipeClass
              }
            >
              + Tarif Ekle
            </NavLink>
            <button
              type="button"
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-ink hover:bg-cream focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
              aria-expanded={menuOpen}
              aria-controls={menuId}
              aria-label={menuOpen ? 'Menüyü kapat' : 'Menüyü aç'}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? (
                <X className="size-5" aria-hidden />
              ) : (
                <Menu className="size-5" aria-hidden />
              )}
            </button>
          </div>

          {/* Masaüstü menü */}
          <nav
            className="hidden items-center gap-3 sm:flex"
            aria-label="Ana menü"
          >
            <InstallPwaButton />
            <NavLink to="/tarifler" className={navClass} end>
              Tüm Tarifler
            </NavLink>
            {!isLoading && user ? (
              <>
                <NavLink to="/tariflerim" className={navClass} end>
                  Tariflerim
                </NavLink>
                <NavLink to="/hesabim" className={navClass} end>
                  Hesabım
                </NavLink>
                <NavLink
                  to="/tarif-ekle"
                  className={({ isActive }) =>
                    isActive ? addRecipeActiveClass : addRecipeClass
                  }
                  end
                >
                  + Tarif Ekle
                </NavLink>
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
                <NavLink to="/giris" className={navClass} end>
                  Giriş
                </NavLink>
                <NavLink
                  to="/tarif-ekle"
                  className={({ isActive }) =>
                    isActive ? addRecipeActiveClass : addRecipeClass
                  }
                  end
                >
                  + Tarif Ekle
                </NavLink>
              </>
            )}
          </nav>
        </div>

        {/* Mobil menü paneli — absolute: isHome h-svh düzenini bozmaz */}
        {menuOpen ? (
          <div
            id={menuId}
            className="absolute inset-x-0 top-full border-b border-line/80 bg-cream/95 backdrop-blur-sm"
          >
            <nav
              aria-label="Mobil menü"
              className="mx-auto flex w-full max-w-6xl flex-col gap-0.5 px-4 py-2 sm:px-8"
            >
              <InstallPwaButton menuItem />
              <NavLink
                to="/tarifler"
                className={menuClass}
                end
                onClick={() => setMenuOpen(false)}
              >
                Tüm Tarifler
              </NavLink>
              {!isLoading && user ? (
                <>
                  <NavLink
                    to="/tariflerim"
                    className={menuClass}
                    end
                    onClick={() => setMenuOpen(false)}
                  >
                    Tariflerim
                  </NavLink>
                  <NavLink
                    to="/hesabim"
                    className={menuClass}
                    end
                    onClick={() => setMenuOpen(false)}
                  >
                    Hesabım
                  </NavLink>
                  <button
                    type="button"
                    className={`${menuRowIdle} text-ink-muted hover:text-ink`}
                    onClick={() => {
                      setMenuOpen(false)
                      logout.mutate()
                    }}
                  >
                    Çıkış
                  </button>
                </>
              ) : (
                <>
                  <NavLink
                    to="/giris"
                    className={menuClass}
                    end
                    onClick={() => setMenuOpen(false)}
                  >
                    Giriş
                  </NavLink>
                  <NavLink
                    to="/kayit"
                    className={menuClass}
                    end
                    onClick={() => setMenuOpen(false)}
                  >
                    Kayıt ol
                  </NavLink>
                </>
              )}
            </nav>
          </div>
        ) : null}
      </header>

      <main
        className={[
          'mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 sm:px-8',
          isHome ? 'min-h-0 overflow-hidden py-1 sm:py-2' : 'py-3 sm:py-4',
        ].join(' ')}
      >
        {!isHome ? (
          <div className="mb-3 shrink-0 sm:mb-4">
            <BackButton fallback={backFallback(pathname)} />
          </div>
        ) : null}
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
