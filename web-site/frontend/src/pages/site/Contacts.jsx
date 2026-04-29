import { Mail, MapPin, Phone, Instagram, ExternalLink } from 'lucide-react'
import { useLanguage } from '../../context/LanguageContext'

export default function Contacts() {
  const { t } = useLanguage()

  const mapSrc =
    'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d2504.485!2d71.4304!3d51.1801!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x0!2zNTHCsDEwJzQ4LjQiTiA3McKwMjUnNDkuNCJF!5e0!3m2!1sru!2skz!4v1713600000000'

  return (
    <section className="space-y-12 py-8">
      {/* Header */}
      <div className="site-fade-up">
        <p className="site-eyebrow">{t('Свяжитесь с нами')}</p>
        <h1 className="site-title mt-4">{t('Контакты')}</h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-[var(--site-muted)] md:text-lg">
          {t('Мы — сервис бронирования фотостудий. Если вы студия и хотите подключиться, оставьте заявку. Клиенты могут связаться с поддержкой по любым вопросам бронирования.')}
        </p>
        <div className="mt-6 h-px max-w-xs bg-gradient-to-r from-[var(--site-accent)] to-transparent opacity-50" />
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_1.3fr]">
        {/* Contact cards */}
        <div className="space-y-5 site-fade-up anim-delay-100">
          {/* Office */}
          <div className="site-card group">
            <div className="flex items-start gap-3">
              <div
                className="mt-0.5 shrink-0 rounded-full p-2.5 transition-colors"
                style={{ background: 'rgba(200,165,92,0.1)', border: '1px solid rgba(200,165,92,0.2)' }}
              >
                <MapPin className="h-4 w-4 text-[var(--site-accent)]" />
              </div>
              <div>
                <h3 className="text-xs uppercase tracking-[0.32em] text-[var(--site-muted)]">{t('Офис')}</h3>
                <p className="mt-2 text-base text-[var(--site-ink)]">
                  {t('г. Астана, Космонавтов 30')}
                </p>
              </div>
            </div>
          </div>

          {/* Phones */}
          <div className="site-card space-y-4">
            <div className="flex items-center gap-3 mb-1">
              <div
                className="shrink-0 rounded-full p-2.5"
                style={{ background: 'rgba(200,165,92,0.1)', border: '1px solid rgba(200,165,92,0.2)' }}
              >
                <Phone className="h-4 w-4 text-[var(--site-accent)]" />
              </div>
              <h3 className="text-xs uppercase tracking-[0.32em] text-[var(--site-muted)]">{t('Телефоны')}</h3>
            </div>
            <div className="space-y-3 text-sm pl-11">
              <a href="tel:+77019298996" className="flex items-center gap-2 text-[var(--site-ink)] hover:text-[var(--site-accent)] transition-colors">
                +7 (701) 929 89 96
                <span
                  className="rounded-full px-2 py-0.5 text-[9px] uppercase tracking-wider"
                  style={{ background: 'rgba(200,165,92,0.15)', color: 'var(--site-accent)' }}
                >
                  WA
                </span>
              </a>
              <a href="tel:+77769298996" className="flex items-center gap-2 text-[var(--site-ink)] hover:text-[var(--site-accent)] transition-colors">
                +7 (776) 929 89 96
              </a>
              <a href="tel:+77019085238" className="flex items-center gap-2 text-[var(--site-muted)] hover:text-[var(--site-accent)] transition-colors">
                +7 (701) 908 52 38&nbsp;
                <span className="text-xs">{t('(по аренде)')}</span>
              </a>
            </div>
          </div>

          {/* Online */}
          <div className="site-card space-y-4">
            <div className="flex items-center gap-3 mb-1">
              <div
                className="shrink-0 rounded-full p-2.5"
                style={{ background: 'rgba(200,165,92,0.1)', border: '1px solid rgba(200,165,92,0.2)' }}
              >
                <Mail className="h-4 w-4 text-[var(--site-accent)]" />
              </div>
              <h3 className="text-xs uppercase tracking-[0.32em] text-[var(--site-muted)]">{t('Онлайн')}</h3>
            </div>
            <div className="space-y-3 text-sm pl-11">
              <a href="mailto:studio@studioflow.kz" className="flex items-center gap-2 text-[var(--site-ink)] hover:text-[var(--site-accent)] transition-colors">
                <Mail className="h-4 w-4 shrink-0" />
                studio@studioflow.kz
              </a>
              <a href="https://instagram.com/studioflow" className="flex items-center gap-2 text-[var(--site-ink)] hover:text-[var(--site-accent)] transition-colors">
                <Instagram className="h-4 w-4 shrink-0" />
                @studioflow
              </a>
              <a href="https://go.2gis.com/ihxr9" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-[var(--site-accent)] hover:text-[var(--site-ink)] transition-colors">
                <ExternalLink className="h-4 w-4 shrink-0" />
                {t('Как добраться')}
              </a>
            </div>
          </div>
        </div>

        {/* Real Map */}
        <div className="site-map site-fade-up anim-delay-300 overflow-hidden" style={{ minHeight: '420px' }}>
          <iframe
            title="StudioFlow на карте"
            src={mapSrc}
            width="100%"
            height="100%"
            style={{ border: 0, minHeight: '420px', display: 'block', filter: 'invert(0.9) hue-rotate(180deg) saturate(0.5)' }}
            allowFullScreen
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
          {/* Info overlay */}
          <div className="site-map-info">
            <p className="text-[10px] uppercase tracking-[0.3em] text-[var(--site-accent)]">StudioFlow</p>
            <p className="mt-1 text-sm text-[var(--site-ink)] font-medium">{t('Космонавтов 30')}</p>
            <a
              href="https://go.2gis.com/ihxr9"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 flex items-center gap-1 text-[10px] uppercase tracking-[0.24em] text-[var(--site-muted)] hover:text-[var(--site-accent)] transition-colors"
            >
              <ExternalLink className="h-3 w-3" />
              {t('Открыть в 2GIS')}
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
