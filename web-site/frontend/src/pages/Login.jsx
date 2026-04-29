import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useLanguage } from '../context/LanguageContext'
import LanguageToggle from '../components/LanguageToggle'
import { Eye, EyeOff, ArrowRight } from 'lucide-react'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const { login } = useAuth()
  const navigate = useNavigate()
  const { t } = useLanguage()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError(false)
    try {
      const data = await login({ email, password })
      if (data?.role === 'client') navigate('/booking')
      else navigate('/admin')
    } catch (err) {
      setError(true)
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="site-shell min-h-screen relative overflow-hidden">
      {/* Background video */}
      <video
        className="site-hero-video"
        src="/video/fon.mp4"
        autoPlay muted loop playsInline preload="auto"
      />
      {/* Overlay */}
      <div className="site-hero-overlay" style={{ background: 'linear-gradient(135deg, rgba(8,8,16,0.92) 0%, rgba(8,8,16,0.75) 50%, rgba(8,8,16,0.88) 100%)' }} />

      {/* Language toggle */}
      <div className="absolute right-6 top-6 z-20">
        <LanguageToggle compact />
      </div>

      {/* Content */}
      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-5xl flex-col justify-center gap-12 px-6 py-16 lg:flex-row lg:items-center">
        {/* Left side text */}
        <div className="max-w-md site-fade-up">
          <p className="site-eyebrow">StudioFlow</p>
          <h1 className="site-title mt-4">{t('Вход')}</h1>
          <div className="mt-4 h-px w-12 bg-[var(--site-accent)] opacity-60" />
          <p className="mt-6 text-base leading-relaxed text-[var(--site-muted)]">
            {t('Войдите в аккаунт, чтобы управлять бронями, подтверждать оплату и отслеживать статус съемок.')}
          </p>
          <Link
            to="/"
            className="mt-8 inline-flex items-center gap-2 text-xs uppercase tracking-[0.3em] text-[var(--site-ink)] hover:text-[var(--site-accent)] transition-colors border-b border-[color:var(--site-border)] pb-1 hover:border-[color:var(--site-accent)]"
          >
            {t('На главную')}
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        {/* Form card */}
        <div className={`site-card site-fade-up anim-delay-200 w-full max-w-lg ${error ? 'animate-shake' : ''}`}>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-xs uppercase tracking-[0.28em] text-[var(--site-muted)] mb-2">
                {t('Email')}
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="site-input"
                placeholder="you@studioflow.kz"
                required
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-xs uppercase tracking-[0.28em] text-[var(--site-muted)]">
                  {t('Пароль')}
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs uppercase tracking-[0.28em] text-[var(--site-muted)] hover:text-[var(--site-accent)] transition-colors"
                >
                  {t('Забыли пароль?')}
                </Link>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="site-input pr-11"
                  placeholder="••••••••"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-[var(--site-muted)] hover:text-[var(--site-accent)] transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="site-btn-gold w-full justify-center disabled:opacity-60 disabled:cursor-not-allowed disabled:transform-none"
            >
              {loading ? (
                <><div className="h-4 w-4 rounded-full border-2 border-black border-t-transparent animate-spin" />{t('Вход...')}</>
              ) : (
                <>{t('Войти')}<ArrowRight className="h-4 w-4" /></>
              )}
            </button>
          </form>

          <div className="mt-6 h-px bg-gradient-to-r from-transparent via-[var(--site-border)] to-transparent" />

          <p className="mt-6 text-center text-sm text-[var(--site-muted)]">
            {t('Нет аккаунта?')}{' '}
            <Link to="/register" className="text-[var(--site-accent)] hover:text-[var(--site-ink)] transition-colors">
              {t('Зарегистрироваться')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
