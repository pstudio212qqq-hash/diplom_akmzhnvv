import clsx from 'clsx'
import { useLanguage } from '../context/LanguageContext'

export default function LanguageToggle({ compact = false }) {
  const { language, setLanguage } = useLanguage()

  const buttonClass = (isActive) => clsx(
    'rounded-full border px-3 py-1 text-[10px] uppercase tracking-[0.3em] transition',
    compact ? 'px-2 py-1 text-[9px]' : 'px-3 py-1',
    isActive
      ? 'border-[color:var(--site-ink)] text-[var(--site-ink)]'
      : 'border-[color:var(--site-border)] text-[var(--site-muted)] hover:text-[var(--site-ink)]'
  )

  return (
    <div className="flex items-center gap-2">
      <button type="button" onClick={() => setLanguage('kk')} className={buttonClass(language === 'kk')}>
        Қаз
      </button>
      <button type="button" onClick={() => setLanguage('ru')} className={buttonClass(language === 'ru')}>
        Рус
      </button>
    </div>
  )
}
