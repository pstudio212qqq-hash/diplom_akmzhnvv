import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { authAPI } from '../services/api'
import { useLanguage } from '../context/LanguageContext'
import LanguageToggle from '../components/LanguageToggle'

export default function VerifyEmail() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [code, setCode] = useState(['', '', '', '', '', ''])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [canResend, setCanResend] = useState(false)
  const [countdown, setCountdown] = useState(60)
  const email = searchParams.get('email')
  const { t } = useLanguage()

  useEffect(() => {
    if (!email) {
      navigate('/register')
    }
  }, [email, navigate])

  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000)
      return () => clearTimeout(timer)
    } else {
      setCanResend(true)
    }
  }, [countdown])

  const handleInputChange = (index, value) => {
    if (!/^\d*$/.test(value)) return

    const newCode = [...code]
    newCode[index] = value.slice(-1)
    setCode(newCode)

    // Auto-focus next input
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

    setLoading(true)
    try {
      const { data } = await authAPI.verifyEmail({ email, code: verificationCode })

      // Сохраняем токены
      localStorage.setItem('accessToken', data.accessToken)
      localStorage.setItem('refreshToken', data.refreshToken)
      localStorage.setItem('role', data.role)
      localStorage.setItem('userId', data.userId)

      setSuccess(t('Email успешно подтвержден!'))

      setTimeout(() => {
        navigate('/admin')
      }, 1500)
    } catch (err) {
      setError(err.response?.data?.message || t('Неверный код подтверждения'))
    } finally {
      setLoading(false)
    }
  }

  const handleResend = async () => {
    setError('')
    setSuccess('')
    setLoading(true)

    try {
      await authAPI.resendVerificationCode({ email })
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
          <h1 className="site-title mt-4">{t('Подтверждение email')}</h1>
          <p className="mt-4 text-base leading-relaxed text-[var(--site-muted)]">
            {t('Введите 6-значный код, отправленный на ваш адрес:')}
          </p>
          <p className="mt-2 text-sm uppercase tracking-[0.3em] text-[var(--site-ink)]">{email}</p>
        </div>

        <div className="site-card w-full max-w-lg">
          <form className="space-y-6" onSubmit={handleSubmit}>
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
              disabled={loading || code.join('').length !== 6}
              className="w-full rounded-full bg-[var(--site-ink)] px-5 py-3 text-xs uppercase tracking-[0.3em] text-white transition hover:bg-black/90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? t('Проверка...') : t('Подтвердить')}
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
