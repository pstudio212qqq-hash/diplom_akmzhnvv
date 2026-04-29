import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { X, ZoomIn } from 'lucide-react'
import { API_PUBLIC_URL, galleryAPI } from '../../services/api'
import { useLanguage } from '../../context/LanguageContext'

const sizeVariants = [
  { width: 220, height: 300 },
  { width: 260, height: 360 },
  { width: 300, height: 240 },
  { width: 280, height: 330 },
  { width: 320, height: 280 },
  { width: 240, height: 320 },
]

const resolveUrl = (url) => {
  if (!url) return ''
  if (url.startsWith('http')) return url
  return `${API_PUBLIC_URL}${url}`
}

function GalleryCard({ photo, onClick, delay = 0 }) {
  const ref = useRef(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setVisible(true) },
      { threshold: 0.1 }
    )
    if (ref.current) observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])

  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      className="site-gallery-card group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--site-accent)]"
      style={{
        width: `${photo.size.width}px`,
        height: `${photo.size.height}px`,
        transition: `opacity 0.6s ease ${delay}s, transform 0.6s ease ${delay}s`,
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : 'translateY(24px)',
      }}
    >
      <img
        src={photo.src}
        alt={photo.title}
        className="h-full w-full object-cover"
        loading="lazy"
      />
      <div className="site-gallery-overlay" />
      <div className="absolute bottom-4 left-4 right-4 opacity-0 transition-all duration-300 group-hover:opacity-100 translate-y-2 group-hover:translate-y-0">
        <p className="text-sm font-medium text-white">{photo.title}</p>
        <p className="mt-1 text-[10px] uppercase tracking-[0.3em] text-white/70">
          {photo.studioName}
        </p>
      </div>
      <div className="absolute top-3 right-3 opacity-0 transition-all duration-300 group-hover:opacity-100">
        <div className="rounded-full bg-white/10 backdrop-blur-sm p-2 border border-white/20">
          <ZoomIn className="h-4 w-4 text-white" />
        </div>
      </div>
    </button>
  )
}

export default function Gallery() {
  const { t } = useLanguage()
  const [activePhoto, setActivePhoto] = useState(null)
  const [photos, setPhotos] = useState([])
  const [loading, setLoading] = useState(true)
  const scrollContainerRef = useRef(null)
  const isHoveredRef = useRef(false)

  const resolveTitle = (photo) => {
    const name = photo.title || photo.originalName
    if (!name) return t('Работа студии')
    return name.replace(/\.[^/.]+$/, '')
  }

  const loadPhotos = async () => {
    setLoading(true)
    try {
      const { data } = await galleryAPI.getPublic()
      const prepared = data
        .filter((photo) => photo.url)
        .map((photo) => ({
          ...photo,
          src: resolveUrl(photo.url),
          title: resolveTitle(photo),
          size: sizeVariants[Math.floor(Math.random() * sizeVariants.length)],
        }))
      setPhotos(prepared)
    } catch {
      toast.error(t('Не удалось загрузить галерею'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadPhotos() }, [])

  // Auto-scroll logic
  useEffect(() => {
    let animationFrameId
    const scroll = () => {
      if (scrollContainerRef.current && !isHoveredRef.current && photos.length > 0) {
        scrollContainerRef.current.scrollLeft += 1
        
        const { scrollLeft, scrollWidth, clientWidth } = scrollContainerRef.current
        if (scrollLeft + clientWidth >= scrollWidth - 1) {
          scrollContainerRef.current.scrollLeft = 0
        }
      }
      animationFrameId = requestAnimationFrame(scroll)
    }

    const timeout = setTimeout(() => {
      animationFrameId = requestAnimationFrame(scroll)
    }, 2000)

    return () => {
      clearTimeout(timeout)
      cancelAnimationFrame(animationFrameId)
    }
  }, [photos])

  useEffect(() => {
    if (!activePhoto) return
    const handleKeyDown = (event) => { if (event.key === 'Escape') setActivePhoto(null) }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = prev
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [activePhoto])

  return (
    <section className="space-y-12 py-8">
      {/* Header */}
      <div className="site-fade-up">
        <p className="site-eyebrow">{t('Работы студий')}</p>
        <h1 className="site-title mt-4">{t('Галерея')}</h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-[var(--site-muted)] md:text-lg">
          {t('Здесь появляются свежие работы, которые загружают директора фотостудий. Лента обновляется по мере добавления новых съемок на платформу StudioFlow.')}
        </p>
        <div className="mt-6 h-px max-w-xs bg-gradient-to-r from-[var(--site-accent)] to-transparent opacity-50" />
      </div>

      {/* Gallery strip */}
      <div className="site-card site-fade-up anim-delay-200">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs uppercase tracking-[0.3em] text-[var(--site-muted)]">
            {t('Свайпайте вправо, чтобы увидеть больше')}
          </p>
          <span className="text-xs uppercase tracking-[0.3em] text-[var(--site-accent)]">
            {t('{count} фото', { count: photos.length })}
          </span>
        </div>

        {loading ? (
          <div className="mt-8 flex items-center gap-3 text-sm text-[var(--site-muted)]">
            <div className="h-4 w-4 rounded-full border-2 border-[var(--site-accent)] border-t-transparent animate-spin" />
            {t('Загрузка фото...')}
          </div>
        ) : (
          <>
            <div 
              ref={scrollContainerRef}
              className="mt-6 overflow-x-auto pb-6 site-scrollbar touch-pan-x"
              onMouseEnter={() => isHoveredRef.current = true}
              onMouseLeave={() => isHoveredRef.current = false}
              onTouchStart={() => isHoveredRef.current = true}
              onTouchEnd={() => isHoveredRef.current = false}
            >
              <div className="flex w-max items-end gap-5 pr-6">
                {[...photos, ...photos].map((photo, i) => (
                  <GalleryCard
                    key={`${photo._id}-${i}`}
                    photo={photo}
                    onClick={() => setActivePhoto(photo)}
                    delay={Math.min((i % photos.length) * 0.06, 0.5)}
                  />
                ))}
              </div>
            </div>
            {!photos.length && (
              <p className="mt-6 text-sm text-[var(--site-muted)]">
                {t('Пока нет загруженных фотографий.')}
              </p>
            )}
          </>
        )}
      </div>

      {/* Lightbox */}
      {activePhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-4 py-10 site-fade-in"
          style={{ background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(16px)' }}
          role="dialog"
          aria-modal="true"
          onClick={() => setActivePhoto(null)}
        >
          <div
            className="site-scale-in relative w-full max-w-4xl overflow-hidden"
            style={{
              borderRadius: '24px',
              border: '1px solid var(--site-border)',
              background: 'var(--site-glass)',
              boxShadow: '0 40px 100px rgba(0,0,0,0.7)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="absolute right-4 top-4 z-10 rounded-full p-2 text-white transition-all"
              style={{ background: 'rgba(255,255,255,0.1)', backdropFilter: 'blur(8px)', border: '1px solid rgba(255,255,255,0.15)' }}
              onClick={() => setActivePhoto(null)}
              aria-label={t('Закрыть')}
            >
              <X className="h-4 w-4" />
            </button>

            <img
              src={activePhoto.src}
              alt={activePhoto.title}
              className="h-[60vh] w-full object-cover"
            />
            <div className="px-6 py-5">
              <p className="font-serif text-2xl italic text-[var(--site-ink)]">{activePhoto.title}</p>
              <p className="mt-2 text-xs uppercase tracking-[0.3em] text-[var(--site-accent)]">
                {activePhoto.studioName || t('Фотостудия')}
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
