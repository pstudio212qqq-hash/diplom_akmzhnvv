import { useState, useEffect } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { Instagram, Youtube, X } from 'lucide-react'
import clsx from 'clsx'
import { useAuth } from '../context/AuthContext'
import { useLanguage } from '../context/LanguageContext'
import LanguageToggle from './LanguageToggle'

export default function SiteLayout() {
  const { user, logout } = useAuth()
  const { t } = useLanguage()
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const isClient = user?.role === 'client'

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 40)
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const navItems = [
    { label: t('О нас'), to: '/', end: true },
    { label: t('Бронирование'), to: '/booking' },
    { label: t('Галерея'), to: '/gallery' },
    { label: t('Контакты'), to: '/contacts' },
  ]

  const linkClass = ({ isActive }) => clsx(
    'site-nav-link',
    isActive
      ? 'text-[var(--site-accent)] font-semibold'
      : 'text-[var(--site-muted)] hover:text-[var(--site-accent)]'
  )

  const closeMenu = () => setIsMenuOpen(false)

  return (
    <div className="site-shell relative min-h-screen">
      <div className="site-glow" aria-hidden="true" />

      <div className="relative flex min-h-screen">
        {/* ═══ SIDEBAR ═══ */}
        <aside className="hidden lg:flex w-72 xl:w-80 flex-col border-r border-[color:var(--site-border)] backdrop-blur-xl px-10 py-12 sticky top-0 h-screen z-20"
          style={{ background: 'rgba(8,8,16,0.75)' }}>

          {/* Logo glow */}
          <div className="relative text-center">
            <div className="site-sidebar-logo-glow" aria-hidden="true" />
            <div className="relative font-serif text-5xl italic leading-tight tracking-tight text-[var(--site-ink)]">
              <span className="block gold-shimmer-text">Studio</span>
              <span className="block gold-shimmer-text">Flow</span>
            </div>
            <div className="mt-4 text-[11px] uppercase tracking-[0.28em] text-[var(--site-muted)]">
              {t('Платформа бронирования фотостудий')}
            </div>
            {/* golden accent line */}
            <div className="mx-auto mt-6 h-px w-16 bg-gradient-to-r from-transparent via-[var(--site-accent)] to-transparent opacity-60" />
          </div>

          <nav className="mt-14 flex flex-col gap-6 text-[13px] uppercase tracking-[0.34em]">
            {navItems.map((item) => (
              <NavLink key={item.label} to={item.to} end={item.end} className={linkClass}>
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="mt-8">
            <Link
              to="/booking"
              className="site-btn-gold inline-flex items-center justify-center w-full text-center"
            >
              {t('Записаться')}
            </Link>
          </div>

          <div className="mt-8 flex flex-col gap-4 text-[11px] uppercase tracking-[0.3em] text-[var(--site-muted)]">
            {!user ? (
              <>
                <Link to="/login" className="text-[var(--site-ink)] hover:text-[var(--site-accent)] transition-colors">
                  {t('Вход')}
                </Link>
                <Link to="/register" className="text-[var(--site-ink)] hover:text-[var(--site-accent)] transition-colors">
                  {t('Регистрация')}
                </Link>
              </>
            ) : (
              <>
                <Link
                  to={isClient ? '/profile' : '/admin'}
                  className="text-[var(--site-ink)] hover:text-[var(--site-accent)] transition-colors"
                >
                  {isClient ? t('Профиль') : t('Админка')}
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  className="text-left text-[var(--site-muted)] hover:text-[var(--site-ink)] transition-colors"
                >
                  {t('Выйти')}
                </button>
              </>
            )}
          </div>

          <div className="mt-8 flex items-center justify-center">
            <LanguageToggle compact />
          </div>

          <div className="mt-auto">
            <div className="flex items-center justify-center gap-4 text-[var(--site-muted)]">
              <a href="https://youtube.com" className="hover:text-[var(--site-accent)] transition-colors" aria-label="YouTube">
                <Youtube className="h-4 w-4" />
              </a>
              <a href="https://instagram.com" className="hover:text-[var(--site-accent)] transition-colors" aria-label="Instagram">
                <Instagram className="h-4 w-4" />
              </a>
            </div>

            <div className="mt-6 text-center text-xs uppercase tracking-[0.3em] text-[var(--site-muted)] opacity-50">
              &copy; 2026 StudioFlow
            </div>
          </div>
        </aside>

        {/* ═══ MAIN CONTENT ═══ */}
        <div className="flex-1 flex flex-col min-h-screen">
          {/* Top bar */}
          <header className={clsx(
            'sticky top-0 z-20 lg:relative transition-all duration-300',
            scrolled
              ? 'backdrop-blur-xl border-b border-[color:var(--site-border)]'
              : 'bg-transparent'
          )} style={{ background: scrolled ? 'rgba(8,8,16,0.9)' : 'transparent' }}>
            <div className="px-6 py-5 lg:px-12 lg:py-8">
              <div className="mx-auto flex max-w-5xl items-center justify-between gap-6">
                {/* Mobile menu btn */}
                <button
                  type="button"
                  className="lg:hidden rounded-full border border-[color:var(--site-border)] px-4 py-2 text-xs uppercase tracking-[0.3em] text-[var(--site-ink)] hover:border-[color:var(--site-accent)] transition-colors"
                  onClick={() => setIsMenuOpen(true)}
                >
                  {t('Меню')}
                </button>

                {/* Desktop top bar info */}
                <div className="hidden w-full lg:grid grid-cols-[1fr_auto_1fr] text-[11px] uppercase tracking-[0.32em] text-[var(--site-muted)]">
                  <a href="tel:+77019298996" className="justify-self-start hover:text-[var(--site-accent)] transition-colors">
                    +7 701 929 89 96
                  </a>
                  <a href="mailto:studio@studioflow.kz" className="justify-self-center hover:text-[var(--site-accent)] transition-colors">
                    studio@studioflow.kz
                  </a>
                  <div className="flex items-center justify-end gap-4">
                    <span className="text-[var(--site-muted)]">{t('Мы в соц сетях')}</span>
                    <a href="https://youtube.com" className="text-[var(--site-ink)] hover:text-[var(--site-accent)] transition-colors" aria-label="YouTube">
                      <Youtube className="h-4 w-4" />
                    </a>
                    <a href="https://instagram.com" className="text-[var(--site-ink)] hover:text-[var(--site-accent)] transition-colors" aria-label="Instagram">
                      <Instagram className="h-4 w-4" />
                    </a>
                    <LanguageToggle compact />
                    {!user ? (
                      <div className="ml-4 flex items-center gap-4 text-[11px] uppercase tracking-[0.3em]">
                        <Link to="/login" className="text-[var(--site-ink)] hover:text-[var(--site-accent)] transition-colors">
                          {t('Вход')}
                        </Link>
                        <Link to="/register" className="text-[var(--site-accent)] border border-[color:var(--site-accent)] rounded-full px-3 py-1 hover:bg-[var(--site-accent)] hover:text-black transition-all">
                          {t('Регистрация')}
                        </Link>
                      </div>
                    ) : (
                      <div className="ml-4 flex items-center gap-4 text-[11px] uppercase tracking-[0.3em]">
                        <Link
                          to={isClient ? '/profile' : '/admin'}
                          className="text-[var(--site-ink)] hover:text-[var(--site-accent)] transition-colors"
                        >
                          {isClient ? t('Профиль') : t('Админка')}
                        </Link>
                        <button
                          type="button"
                          onClick={logout}
                          className="text-[var(--site-muted)] hover:text-[var(--site-ink)] transition-colors"
                        >
                          {t('Выйти')}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </header>

          <main className="flex-1 px-6 pb-16 lg:px-12">
            <div className="mx-auto w-full max-w-5xl">
              <Outlet />
            </div>
          </main>

          {/* Footer */}
          <footer className="border-t border-[color:var(--site-border)] px-6 py-8 lg:px-12"
            style={{ background: 'rgba(8,8,16,0.9)' }}>
            <div className="mx-auto max-w-5xl flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] uppercase tracking-[0.28em] text-[var(--site-muted)]">
              <span>© 2026 StudioFlow</span>
              <div className="flex items-center gap-6">
                <a href="tel:+77019298996" className="hover:text-[var(--site-accent)] transition-colors">+7 701 929 89 96</a>
                <a href="mailto:studio@studioflow.kz" className="hover:text-[var(--site-accent)] transition-colors">studio@studioflow.kz</a>
              </div>
              <div className="flex gap-4">
                <a href="https://youtube.com" className="hover:text-[var(--site-accent)] transition-colors" aria-label="YouTube"><Youtube className="h-4 w-4" /></a>
                <a href="https://instagram.com" className="hover:text-[var(--site-accent)] transition-colors" aria-label="Instagram"><Instagram className="h-4 w-4" /></a>
              </div>
            </div>
          </footer>
        </div>
      </div>

      {/* ═══ MOBILE MENU ═══ */}
      {isMenuOpen && (
        <div className="fixed inset-0 z-50 site-scale-in" style={{ background: 'rgba(8,8,16,0.98)', backdropFilter: 'blur(20px)' }}>
          <div className="flex h-full flex-col px-6 py-8">
            <div className="flex items-center justify-between">
              <div className="font-serif text-3xl italic gold-shimmer-text">StudioFlow</div>
              <button
                type="button"
                className="rounded-full border border-[color:var(--site-border)] p-2 text-[var(--site-ink)] hover:border-[color:var(--site-accent)] transition-colors"
                onClick={closeMenu}
                aria-label={t('Закрыть меню')}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mx-auto mt-8 h-px w-16 bg-gradient-to-r from-transparent via-[var(--site-accent)] to-transparent opacity-60" />

            <nav className="mt-10 flex flex-col gap-6 text-sm uppercase tracking-[0.34em]">
              {navItems.map((item) => (
                <NavLink
                  key={item.label}
                  to={item.to}
                  end={item.end}
                  className={linkClass}
                  onClick={closeMenu}
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>

            <div className="mt-8 flex flex-col gap-4 text-xs uppercase tracking-[0.3em]">
              {!user ? (
                <>
                  <Link to="/login" onClick={closeMenu} className="text-[var(--site-ink)] hover:text-[var(--site-accent)] transition-colors">
                    {t('Вход')}
                  </Link>
                  <Link to="/register" onClick={closeMenu} className="text-[var(--site-accent)]">
                    {t('Регистрация')}
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    to={isClient ? '/profile' : '/admin'}
                    onClick={closeMenu}
                    className="text-[var(--site-ink)] hover:text-[var(--site-accent)] transition-colors"
                  >
                    {isClient ? t('Профиль') : t('Админка')}
                  </Link>
                  <button
                    type="button"
                    onClick={() => { logout(); closeMenu() }}
                    className="text-left text-[var(--site-muted)] hover:text-[var(--site-ink)] transition-colors"
                  >
                    {t('Выйти')}
                  </button>
                </>
              )}
            </div>

            <div className="mt-8 flex items-center justify-center">
              <LanguageToggle />
            </div>

            <div className="mt-auto space-y-4 text-xs uppercase tracking-[0.28em] text-[var(--site-muted)]">
              <a href="tel:+77019298996" className="block hover:text-[var(--site-accent)] transition-colors">
                +7 701 929 89 96
              </a>
              <a href="mailto:studio@studioflow.kz" className="block hover:text-[var(--site-accent)] transition-colors">
                studio@studioflow.kz
              </a>
              <div className="flex items-center gap-4 text-[var(--site-ink)]">
                <a href="https://youtube.com" aria-label="YouTube" className="hover:text-[var(--site-accent)] transition-colors">
                  <Youtube className="h-5 w-5" />
                </a>
                <a href="https://instagram.com" aria-label="Instagram" className="hover:text-[var(--site-accent)] transition-colors">
                  <Instagram className="h-5 w-5" />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
