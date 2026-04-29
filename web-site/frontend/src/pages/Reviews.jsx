import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Star, Eye, EyeOff } from 'lucide-react'
import { reviewsAPI, API_PUBLIC_URL } from '../services/api'
import { useLanguage } from '../context/LanguageContext'

const resolveUrl = (url) => {
  if (!url) return ''
  if (url.startsWith('http')) return url
  return `${API_PUBLIC_URL}${url}`
}

export default function Reviews() {
  const { t } = useLanguage()
  const [reviews, setReviews] = useState([])
  const [loading, setLoading] = useState(true)
  const [toggling, setToggling] = useState({})

  useEffect(() => {
    loadReviews()
  }, [])

  const loadReviews = async () => {
    setLoading(true)
    try {
      const { data } = await reviewsAPI.getAll()
      setReviews(data)
    } catch (error) {
      toast.error(t('Ошибка загрузки отзывов'))
    } finally {
      setLoading(false)
    }
  }

  const handleTogglePublish = async (id, current) => {
    setToggling(prev => ({ ...prev, [id]: true }))
    try {
      const { data } = await reviewsAPI.togglePublish(id)
      setReviews(prev =>
        prev.map(r => r._id === id ? { ...r, isPublished: data.isPublished } : r)
      )
      toast.success(data.isPublished ? t('Отзыв опубликован') : t('Отзыв скрыт'))
    } catch (error) {
      toast.error(t('Ошибка'))
    } finally {
      setToggling(prev => ({ ...prev, [id]: false }))
    }
  }

  if (loading) {
    return <div className="flex items-center justify-center py-20 text-[var(--site-muted)]">{t('Загрузка...')}</div>
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-[var(--site-ink)] mb-2">{t('Отзывы')}</h1>
        <p className="text-[var(--site-muted)]">{t('Управляйте отзывами клиентов. Опубликованные отзывы будут видны всем посетителям сайта.')}</p>
      </div>

      {reviews.length === 0 ? (
        <div className="card text-center py-16">
          <Star className="w-14 h-14 text-[var(--site-muted)] mx-auto mb-4 opacity-30" />
          <p className="text-[var(--site-muted)]">{t('Пока нет отзывов')}</p>
        </div>
      ) : (
        <div className="card overflow-hidden p-0">
          {/* Table Header */}
          <div className="grid grid-cols-[auto_1fr_auto_auto_auto] gap-4 px-6 py-3 border-b border-white/10 text-xs uppercase tracking-widest text-[var(--site-muted)]">
            <span></span>
            <span>{t('Клиент')}</span>
            <span className="text-center hidden md:block">{t('Отзыв')}</span>
            <span className="text-center">{t('Добавлен')}</span>
            <span className="text-center">{t('Опубликовано')}</span>
          </div>

          <div className="divide-y divide-white/5">
            {reviews.map((review) => (
              <div key={review._id} className="grid grid-cols-[auto_1fr_auto_auto_auto] gap-4 items-center px-6 py-4 hover:bg-white/[0.02] transition-colors">
                {/* Avatar */}
                <div className="w-12 h-12 rounded-full overflow-hidden bg-white/10 flex-shrink-0">
                  {review.clientPhoto ? (
                    <img src={resolveUrl(review.clientPhoto)} className="w-full h-full object-cover" alt="" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-lg font-bold text-[var(--site-accent)]">
                      {(review.clientName || review.name || '?')[0].toUpperCase()}
                    </div>
                  )}
                </div>

                {/* Name & Review */}
                <div className="min-w-0">
                  <p className="font-semibold text-[var(--site-ink)] truncate">
                    {review.clientName || review.name || t('Клиент')}
                  </p>
                  <div className="flex items-center gap-1 mt-0.5 mb-1">
                    {[1, 2, 3, 4, 5].map(star => (
                      <Star key={star} className={`w-3 h-3 ${review.rating >= star ? 'fill-yellow-400 text-yellow-400' : 'text-white/20'}`} />
                    ))}
                  </div>
                  <p className="text-sm text-[var(--site-muted)] line-clamp-2">{review.text}</p>
                  {review.disk && (
                    <p className="text-xs text-[var(--site-accent)] mt-1">📁 {review.disk.title}</p>
                  )}
                  {review.reviewType === 'photographer' && (
                    <span className="inline-block mt-2 px-2 py-0.5 border border-blue-500/30 text-blue-400 text-[10px] uppercase tracking-wider rounded bg-blue-500/10">
                      Отзыв фотографу
                    </span>
                  )}
                  {review.reviewType === 'studio' && (
                    <span className="inline-block mt-2 px-2 py-0.5 border border-[var(--site-accent)]/30 text-[var(--site-accent)] text-[10px] uppercase tracking-wider rounded bg-[var(--site-accent)]/10">
                      Отзыв студии
                    </span>
                  )}
                </div>

                {/* Review text (hidden on mobile) */}
                <div className="hidden md:block w-64" />

                {/* Date */}
                <div className="text-xs text-[var(--site-muted)] text-center whitespace-nowrap">
                  {new Date(review.createdAt).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                </div>

                {/* Toggle Publish */}
                <div className="flex items-center justify-center">
                  <button
                    onClick={() => handleTogglePublish(review._id, review.isPublished)}
                    disabled={toggling[review._id]}
                    title={review.isPublished ? t('Скрыть') : t('Опубликовать')}
                    className={`relative w-11 h-6 rounded-full transition-all duration-300 focus:outline-none ${
                      review.isPublished ? 'bg-[var(--site-accent)]' : 'bg-white/10'
                    }`}
                  >
                    <span className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all duration-300 ${
                      review.isPublished ? 'left-6' : 'left-1'
                    }`} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mt-6 p-4 bg-[var(--site-accent)]/10 border border-[var(--site-accent)]/20 rounded-xl text-sm text-[var(--site-accent)]">
        💡 {t('Опубликованные отзывы отображаются на главной странице сайта, чтобы клиенты могли убедиться в качестве работы студии.')}
      </div>
    </div>
  )
}
