import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Camera, Clock, Star, ArrowRight, Play } from 'lucide-react'
import { useLanguage } from '../../context/LanguageContext'

const steps = [
  {
    num: '01',
    icon: Camera,
    titleKey: 'Выберите услугу',
    descKey: 'Шаг 1 описание',
  },
  {
    num: '02',
    icon: Clock,
    titleKey: 'Забронируйте время',
    descKey: 'Шаг 2 описание',
  },
  {
    num: '03',
    icon: Star,
    titleKey: 'Получите результат',
    descKey: 'Шаг 3 описание',
  },
]

function useScrollReveal() {
  const ref = useRef(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setVisible(true) },
      { threshold: 0.15 }
    )
    if (ref.current) observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])
  return [ref, visible]
}

export default function About() {
  const { t } = useLanguage()
  const [stepsRef, stepsVisible] = useScrollReveal()
  const [aboutRef, aboutVisible] = useScrollReveal()

  return (
    <div>
      {/* ═══ HERO SECTION ═══ */}
      <section className="site-hero -mx-6 lg:-mx-12 -mt-0 mb-24" style={{ minHeight: '92vh' }}>
        <video
          className="site-hero-video"
          src="/video/fon.mp4"
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
        />
        <div className="site-hero-overlay" />

        {/* Floating particles decoration */}
        <div aria-hidden="true" className="absolute inset-0 z-1 overflow-hidden pointer-events-none">
          {[...Array(6)].map((_, i) => (
            <div
              key={i}
              className="absolute rounded-full"
              style={{
                width: `${4 + i * 2}px`,
                height: `${4 + i * 2}px`,
                background: `rgba(200,165,92,${0.1 + i * 0.05})`,
                top: `${15 + i * 13}%`,
                left: `${10 + i * 14}%`,
                animation: `float ${3 + i}s ease-in-out infinite`,
                animationDelay: `${i * 0.4}s`,
                filter: 'blur(1px)',
              }}
            />
          ))}
        </div>

        <div className="site-hero-content">
          {/* Eyebrow */}
          <p className="site-eyebrow site-fade-up" style={{ animationDelay: '0.1s' }}>
            {t('Платформа бронирования')}
          </p>

          {/* Main title */}
          <h1
            className="site-fade-up mt-6 font-serif italic"
            style={{
              fontSize: 'clamp(3.5rem, 10vw, 7rem)',
              lineHeight: 1.05,
              letterSpacing: '-0.01em',
              animationDelay: '0.2s',
            }}
          >
            <span className="gold-shimmer-text">Studio</span>
            <span className="text-[var(--site-ink)]">Flow</span>
          </h1>

          {/* Sub title */}
          <p
            className="site-fade-up mt-6 mx-auto max-w-xl text-base md:text-lg leading-relaxed"
            style={{ color: 'rgba(240,237,232,0.75)', animationDelay: '0.35s' }}
          >
            {t('StudioFlow — это платформа, которая объединяет фотостудии, помогает клиентам быстро находить свободные слоты и организовывать съемки без лишних переписок. Каждая студия ведет свои услуги, команду и график отдельно.')}
          </p>

          {/* CTA buttons */}
          <div
            className="site-fade-up mt-10 flex flex-wrap items-center justify-center gap-4"
            style={{ animationDelay: '0.5s' }}
          >
            <Link to="/booking" className="site-btn-gold">
              {t('Записаться')}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/gallery" className="site-btn-outline">
              <Play className="h-4 w-4" />
              {t('Галерея работ')}
            </Link>
          </div>

          {/* Scroll indicator */}
          <div
            className="site-fade-up absolute bottom-10 left-1/2 -translate-x-1/2"
            style={{ animationDelay: '0.8s' }}
            aria-hidden="true"
          >
            <div className="flex flex-col items-center gap-2">
              <span className="text-[10px] uppercase tracking-[0.4em] text-[var(--site-muted)]">{t('Листайте')}</span>
              <div className="h-10 w-px bg-gradient-to-b from-[var(--site-accent)] to-transparent animate-pulse" />
            </div>
          </div>
        </div>
      </section>

      {/* ═══ HOW IT WORKS ═══ */}
      <section ref={stepsRef} className="mb-24">
        <div className="text-center mb-12">
          <p className={`site-eyebrow transition-all duration-700 ${stepsVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>
            {t('Как это работает')}
          </p>
          <h2
            className={`site-title mt-4 transition-all duration-700 delay-100 ${stepsVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}
          >
            {t('Три простых шага')}
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {steps.map((step, i) => {
            const Icon = step.icon
            return (
              <div
                key={step.num}
                className="site-step-card"
                style={{
                  transition: `opacity 0.6s ease ${i * 0.15}s, transform 0.6s ease ${i * 0.15}s`,
                  opacity: stepsVisible ? 1 : 0,
                  transform: stepsVisible ? 'translateY(0)' : 'translateY(28px)',
                }}
              >
                <span className="site-step-number">{step.num}</span>
                <div className="relative z-10">
                  <div
                    className="mb-4 inline-flex items-center justify-center rounded-full p-3"
                    style={{ background: 'rgba(200,165,92,0.1)', border: '1px solid rgba(200,165,92,0.25)' }}
                  >
                    <Icon className="h-5 w-5 text-[var(--site-accent)]" />
                  </div>
                  <h3 className="text-base font-semibold text-[var(--site-ink)]">{t(step.titleKey)}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--site-muted)]">{t(step.descKey)}</p>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* ═══ ABOUT TEXT ═══ */}
      <section
        ref={aboutRef}
        className="mb-24 site-card"
        style={{
          transition: 'opacity 0.8s ease, transform 0.8s ease',
          opacity: aboutVisible ? 1 : 0,
          transform: aboutVisible ? 'translateY(0)' : 'translateY(32px)',
        }}
      >
        <p className="site-eyebrow">{t('Платформа бронирования')}</p>
        <h2 className="site-title mt-4">{t('О нас')}</h2>
        <div className="mt-6 h-px bg-gradient-to-r from-[var(--site-accent)] via-transparent to-transparent opacity-40" />
        <p className="mt-6 max-w-[600px] text-base leading-relaxed text-[var(--site-muted)] md:text-lg">
          {t('StudioFlow — это платформа, которая объединяет фотостудии, помогает клиентам быстро находить свободные слоты и организовывать съемки без лишних переписок. Каждая студия ведет свои услуги, команду и график отдельно.')}
        </p>
        <p className="mt-4 max-w-[600px] text-base leading-relaxed text-[var(--site-muted)] md:text-lg">
          {t('Клиенты видят доступные услуги и выбирают удобное время. Менеджер связывается после заявки, подтверждает оплату и статус, а фотограф получает назначенные заказы и отправляет ссылку на готовые снимки.')}
        </p>
        <Link to="/booking" className="site-btn-gold mt-8 inline-flex">
          {t('Начать бронирование')}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </section>
    </div>
  )
}
