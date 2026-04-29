import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { authAPI } from '../services/api'
import { useLanguage } from '../context/LanguageContext'
import LanguageToggle from '../components/LanguageToggle'

export default function ForgotPassword() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const { t } = useLanguage()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      await authAPI.forgotPassword({ email })
      // Переходим на страницу сброса пароля с email
      navigate(`/reset-password?email=${encodeURIComponent(email)}`)
    } catch (err) {
      setError(err.response?.data?.message || t('Ошибка при отправке кода'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="site-shell min-h-screen">
      <div className="site-glow" aria-hidden="true" />
      <div className="relative mx-auto flex min-h-screen w-full max-w-5xl flex-col justify-center gap-12 px-6 py-16 lg:flex-row lg:items-center">
        <div className="absolute right-0 top-6">
          <LanguageToggle compact />
        </div>
        <div className="max-w-md">
          <p className="site-eyebrow">StudioFlow</p>
          <h1 className="site-title mt-4">{t('Восстановление пароля')}</h1>
          <p className="mt-4 text-base leading-relaxed text-[var(--site-muted)]">
            {t('Укажите email, и мы отправим вам код для сброса пароля.')}
          </p>
          <Link
            to="/login"
            className="mt-8 inline-flex items-center gap-2 text-xs uppercase tracking-[0.3em] text-[var(--site-ink)] border-b border-[color:var(--site-ink)] pb-1"
          >
            {t('Вернуться к входу')}
          </Link>
        </div>

        <div className="site-card w-full max-w-lg">
          <form className="space-y-6" onSubmit={handleSubmit}>
            <div>
              <label className="block text-xs uppercase tracking-[0.28em] text-[var(--site-muted)] mb-2">
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-full border border-[color:var(--site-border)] bg-white/80 px-4 py-3 text-sm text-[var(--site-ink)] placeholder-[color:var(--site-muted)] focus:outline-none focus:ring-2 focus:ring-[color:var(--site-accent)]"
                placeholder="you@studioflow.kz"
              />
            </div>

            {error && (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-[var(--site-ink)] px-5 py-3 text-xs uppercase tracking-[0.3em] text-white transition hover:bg-black/90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? t('Отправка...') : t('Отправить код')}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
