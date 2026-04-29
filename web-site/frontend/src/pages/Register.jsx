import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Check, X, Eye, EyeOff, ArrowRight } from 'lucide-react'
import { useLanguage } from '../context/LanguageContext'
import LanguageToggle from '../components/LanguageToggle'

export default function Register() {
  const [formData, setFormData] = useState({ name: '', email: '', password: '', confirmPassword: '', phone: '' })
  const [loading, setLoading] = useState(false)
  const [showPasswordHints, setShowPasswordHints] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const { register } = useAuth()
  const navigate = useNavigate()
  const { t } = useLanguage()

  const validatePassword = (password) => ({
    minLength: password.length >= 6,
    hasUpperCase: /[A-ZА-ЯЁ]/.test(password),
    hasSpecialChar: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password),
  })

  const passwordValidation = validatePassword(formData.password)
  const isPasswordValid = passwordValidation.minLength && passwordValidation.hasUpperCase && passwordValidation.hasSpecialChar
  const doPasswordsMatch = formData.password === formData.confirmPassword && formData.confirmPassword !== ''

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!isPasswordValid || !doPasswordsMatch) return
    setLoading(true)
    try {
      // Don't send confirmPassword to API
      const { confirmPassword, ...registerData } = formData
      await register(registerData)
      navigate('/booking')
    } catch (error) {
      console.error(error)
    } finally {
      setLoading(false)
    }
  }

  const ValidationRow = ({ valid, label }) => (
    <div className="flex items-center gap-2">
      {valid
        ? <Check className="w-4 h-4 text-emerald-400" />
        : <X className="w-4 h-4 text-rose-400" />}
      <span className={valid ? 'text-emerald-400' : 'text-[var(--site-muted)]'}>{label}</span>
    </div>
  )

  return (
    <div className="site-shell min-h-screen relative overflow-hidden">
      {/* Background video */}
      <video
        className="site-hero-video"
        src="/video/fon.mp4"
        autoPlay muted loop playsInline preload="auto"
      />
      {/* Overlay */}
      <div className="site-hero-overlay" style={{ background: 'linear-gradient(135deg, rgba(8,8,16,0.92) 0%, rgba(8,8,16,0.72) 50%, rgba(8,8,16,0.88) 100%)' }} />

      {/* Language toggle */}
      <div className="absolute right-6 top-6 z-20">
        <LanguageToggle compact />
      </div>

      {/* Content */}
      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-5xl flex-col justify-center gap-12 px-6 py-16 lg:flex-row lg:items-center">
        {/* Left text */}
        <div className="max-w-md site-fade-up">
          <p className="site-eyebrow">StudioFlow</p>
          <h1 className="site-title mt-4">{t('Регистрация')}</h1>
          <div className="mt-4 h-px w-12 bg-[var(--site-accent)] opacity-60" />
          <p className="mt-6 text-base leading-relaxed text-[var(--site-muted)]">
            {t('Создайте аккаунт, чтобы бронировать фотостудии и отслеживать статус ваших заявок.')}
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
        <div className="site-card site-fade-up anim-delay-200 w-full max-w-lg">
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Name */}
            <div>
              <label className="block text-xs uppercase tracking-[0.28em] text-[var(--site-muted)] mb-2">{t('Имя')}</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="site-input"
                required
              />
            </div>

            {/* Email */}
            <div>
              <label className="block text-xs uppercase tracking-[0.28em] text-[var(--site-muted)] mb-2">Email</label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="site-input"
                required
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Password */}
              <div>
                <label className="block text-xs uppercase tracking-[0.28em] text-[var(--site-muted)] mb-2">{t('Пароль')}</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    onFocus={() => setShowPasswordHints(true)}
                    className="site-input pr-11"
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

              {/* Confirm Password */}
              <div>
                <label className="block text-xs uppercase tracking-[0.28em] text-[var(--site-muted)] mb-2">{t('Подтвердите пароль')}</label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={formData.confirmPassword}
                    onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                    className={`site-input pr-11 ${formData.confirmPassword && !doPasswordsMatch ? 'border-rose-500' : ''}`}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-[var(--site-muted)] hover:text-[var(--site-accent)] transition-colors"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            {showPasswordHints && (
              <div
                className="mt-3 rounded-2xl border p-4 text-xs"
                style={{ background: 'rgba(255,255,255,0.03)', borderColor: 'var(--site-border)' }}
              >
                <p className="mb-3 uppercase tracking-[0.24em] text-[10px] text-[var(--site-muted)]">
                  {t('Требования к паролю')}
                </p>
                <div className="space-y-2">
                  <ValidationRow valid={passwordValidation.minLength} label={t('Минимум 6 символов')} />
                  <ValidationRow valid={passwordValidation.hasUpperCase} label={t('Содержит заглавную букву')} />
                  <ValidationRow valid={passwordValidation.hasSpecialChar} label={t('Содержит специальный символ')} />
                  <ValidationRow valid={doPasswordsMatch} label={t('Пароли совпадают')} />
                </div>
              </div>
            )}

            {/* Phone */}
            <div>
              <label className="block text-xs uppercase tracking-[0.28em] text-[var(--site-muted)] mb-2">{t('Телефон')}</label>
              <input
                type="tel"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="site-input"
              />
            </div>

            <button
              type="submit"
              disabled={loading || !isPasswordValid || !doPasswordsMatch}
              className="site-btn-gold w-full justify-center disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
            >
              {loading ? (
                <><div className="h-4 w-4 rounded-full border-2 border-black border-t-transparent animate-spin" />{t('Регистрация...')}</>
              ) : (
                <>{t('Зарегистрироваться')}<ArrowRight className="h-4 w-4" /></>
              )}
            </button>
          </form>

          <div className="mt-6 h-px bg-gradient-to-r from-transparent via-[var(--site-border)] to-transparent" />

          <p className="mt-6 text-center text-sm text-[var(--site-muted)]">
            {t('Уже есть аккаунт?')}{' '}
            <Link to="/login" className="text-[var(--site-accent)] hover:text-[var(--site-ink)] transition-colors">
              {t('Войти')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
