import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { authAPI } from '../services/api'
import { useLanguage } from '../context/LanguageContext'
import LanguageToggle from '../components/LanguageToggle'

export default function ResetPassword() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [code, setCode] = useState(['', '', '', '', '', ''])
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [canResend, setCanResend] = useState(false)
  const [countdown, setCountdown] = useState(60)
  const [showPassword, setShowPassword] = useState(false)
  const email = searchParams.get('email')
  const { t } = useLanguage()

  useEffect(() => {
    if (!email) {
      navigate('/forgot-password')
    }
  }, [email, navigate])

  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000)
      return () => clearTimeout(timer)
    }
    setCanResend(true)
  }, [countdown])

  const handleInputChange = (index, value) => {
    if (!/^\d*$/.test(value)) return

    const newCode = [...code]
    newCode[index] = value.slice(-1)
    setCode(newCode)

    if (value && index < 5) {
      document.getElementById(`code-${index + 1}`)?.focus()
    }
  }

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !code[index] && index > 0) {
      document.getElementById(`code-${index - 1}`)?.focus()
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')

    const verificationCode = code.join('')
    if (verificationCode.length !== 6) {
      setError(t('Введите 6-значный код'))
      return
    }

    if (newPassword !== confirmPassword) {
      setError(t('Пароли не совпадают'))
      return
    }

    if (newPassword.length < 6) {
      setError(t('Пароль должен быть минимум 6 символов'))
      return
    }

    setLoading(true)
    try {
      await authAPI.resetPassword({ email, code: verificationCode, newPassword })
      setSuccess(t('Пароль успешно изменен!'))

      setTimeout(() => {
        navigate('/login')
      }, 1500)
    } catch (err) {
      setError(err.response?.data?.message || t('Ошибка при сбросе пароля'))
    } finally {
      setLoading(false)
    }
  }

  const handleResend = async () => {
    setError('')
    setSuccess('')
    setLoading(true)

    try {
      await authAPI.forgotPassword({ email })
      setSuccess(t('Код отправлен повторно'))
      setCountdown(60)
      setCanResend(false)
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
          <h1 className="site-title mt-4">{t('Сброс пароля')}</h1>
          <p className="mt-4 text-base leading-relaxed text-[var(--site-muted)]">
            {t('Введите код из письма и новый пароль, чтобы восстановить доступ.')}
          </p>
        </div>

        <div className="site-card w-full max-w-lg">
          <form className="space-y-6" onSubmit={handleSubmit}>
            <div>
              <label className="mb-2 block text-xs uppercase tracking-[0.28em] text-[var(--site-muted)]">
                {t('Код подтверждения')}
              </label>
              <div className="flex justify-center gap-2">
                {code.map((digit, index) => (
                  <input
                    key={index}
                    id={`code-${index}`}
                    type="text"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleInputChange(index, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(index, e)}
                    className="h-14 w-12 rounded-2xl border border-[color:var(--site-border)] bg-white/80 text-center text-2xl font-semibold text-[var(--site-ink)] focus:outline-none focus:ring-2 focus:ring-[color:var(--site-accent)]"
                    disabled={loading}
                  />
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="newPassword" className="mb-2 block text-xs uppercase tracking-[0.28em] text-[var(--site-muted)]">
                {t('Новый пароль')}
              </label>
              <div className="relative">
                <input
                  id="newPassword"
                  name="newPassword"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-full border border-[color:var(--site-border)] bg-white/80 px-4 py-3 text-sm text-[var(--site-ink)] placeholder-[color:var(--site-muted)] focus:outline-none focus:ring-2 focus:ring-[color:var(--site-accent)] pr-11"
                  placeholder={t('Минимум 6 символов')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-[var(--site-muted)]"
                >
                  {showPassword ? (
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.542 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                    </svg>
                  ) : (
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="confirmPassword" className="mb-2 block text-xs uppercase tracking-[0.28em] text-[var(--site-muted)]">
                {t('Повторите пароль')}
              </label>
              <input
                id="confirmPassword"
                name="confirmPassword"
                type={showPassword ? 'text' : 'password'}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded-full border border-[color:var(--site-border)] bg-white/80 px-4 py-3 text-sm text-[var(--site-ink)] placeholder-[color:var(--site-muted)] focus:outline-none focus:ring-2 focus:ring-[color:var(--site-accent)]"
                placeholder={t('Повторите пароль')}
              />
            </div>

            {error && (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                {error}
              </div>
            )}

            {success && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                {success}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-[var(--site-ink)] px-5 py-3 text-xs uppercase tracking-[0.3em] text-white transition hover:bg-black/90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? t('Изменение...') : t('Изменить пароль')}
            </button>

            <div className="text-center text-xs uppercase tracking-[0.28em] text-[var(--site-muted)]">
              {!canResend ? (
                <span>{t('Повторная отправка через {countdown} сек', { countdown })}</span>
              ) : (
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={loading}
                  className="text-[var(--site-ink)] hover:text-[var(--site-accent)]"
                >
                  {t('Отправить код повторно')}
                </button>
              )}
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
