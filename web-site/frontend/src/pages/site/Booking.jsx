import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Calendar, Clock, MapPin, User, X, CheckCircle, Star, MessageSquare, Image as ImageIcon, Search, Maximize2 } from 'lucide-react'
import { ordersAPI, servicesAPI, studiosAPI, reviewsAPI, API_PUBLIC_URL } from '../../services/api'
import { useAuth } from '../../context/AuthContext'
import { useLanguage } from '../../context/LanguageContext'

const formatDate = (value) => {
  if (!value) return ''
  const [year, month, day] = value.split('-')
  return `${day}.${month}.${year}`
}

export default function Booking() {
  const { user } = useAuth()
  const { t } = useLanguage()
  const [services, setServices] = useState([])
  const [selectedService, setSelectedService] = useState('')
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0])
  const [availability, setAvailability] = useState([])
  const [selectedCity, setSelectedCity] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [bookingData, setBookingData] = useState(null)
  const [photographers, setPhotographers] = useState([])
  const [selectedPhotographer, setSelectedPhotographer] = useState('')
  const [showAuthPrompt, setShowAuthPrompt] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const [reviewsData, setReviewsData] = useState({ show: false, studioName: '', reviews: [], loading: false })
  const [locationsData, setLocationsData] = useState({ show: false, studioName: '', locations: [] })
  const [lightbox, setLightbox] = useState(null)

  useEffect(() => { loadServices() }, [])
  useEffect(() => { if (selectedService) loadAvailability() }, [selectedService, selectedDate])

  const serviceOptions = useMemo(() => {
    const names = services.map((s) => s.name)
    return Array.from(new Set(names))
  }, [services])

  const filteredServiceOptions = useMemo(() => {
    if (!searchQuery) return serviceOptions
    return serviceOptions.filter(name => 
      name.toLowerCase().includes(searchQuery.toLowerCase())
    )
  }, [serviceOptions, searchQuery])

  const cityOptions = useMemo(() => {
    const cities = availability.map(item => item.studio.city)
    return Array.from(new Set(cities.filter(Boolean))).sort()
  }, [availability])

  const filteredAvailability = useMemo(() => {
    return availability.filter(item => {
      const matchCity = !selectedCity || item.studio.city === selectedCity
      const matchSearch = !searchQuery || 
        item.studio.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.service.name.toLowerCase().includes(searchQuery.toLowerCase())
      return matchCity && matchSearch
    })
  }, [availability, selectedCity, searchQuery])

  // Auto-select first service if search filters down to one
  useEffect(() => {
    if (searchQuery && filteredServiceOptions.length === 1 && filteredServiceOptions[0] !== selectedService) {
      setSelectedService(filteredServiceOptions[0])
    }
  }, [filteredServiceOptions, searchQuery, selectedService])

  // Reset city when service or date changes and the currently selected city is no longer available
  useEffect(() => {
    if (selectedCity && !cityOptions.includes(selectedCity)) {
      if (!loading && availability.length > 0) {
        setSelectedCity('')
      }
    }
  }, [cityOptions, selectedCity, loading, availability.length])

  const loadServices = async () => {
    try {
      const { data } = await servicesAPI.getPublic()
      setServices(data)
      if (!selectedService && data.length) setSelectedService(data[0].name)
      else if (!data.length) { setAvailability([]); setLoading(false) }
    } catch {
      toast.error(t('Не удалось загрузить услуги'))
      setLoading(false)
    }
  }

  const loadAvailability = async () => {
    setLoading(true)
    try {
      const { data } = await studiosAPI.getAvailability({ date: selectedDate, serviceName: selectedService })
      setAvailability(data)
    } catch (error) {
      toast.error(error.response?.data?.message || t('Ошибка загрузки слотов'))
    } finally {
      setLoading(false)
    }
  }

  const handleSlotClick = async (item, slot) => {
    if (!user) { setShowAuthPrompt(true); return }
    if (user.role !== 'client') { toast.error(t('Бронировать может только клиент')); return }
    setBookingData({ studio: item.studio, service: item.service, slot })
    setSelectedPhotographer('')
    try {
      const { data } = await studiosAPI.getAvailablePhotographers(item.studio._id, {
        serviceId: item.service._id, date: selectedDate, startTime: slot.startTime,
      })
      setPhotographers(data)
    } catch { toast.error(t('Не удалось загрузить фотографов')) }
  }

  const closeBooking = () => { setBookingData(null); setPhotographers([]); setSelectedPhotographer('') }

  const handleBookingSubmit = async (event) => {
    event.preventDefault()
    if (!bookingData) return
    if (!selectedPhotographer) { toast.error(t('Выберите фотографа')); return }
    setSubmitting(true)
    try {
      await ordersAPI.create({
        studioId: bookingData.studio._id,
        serviceId: bookingData.service._id,
        photographerId: selectedPhotographer,
        date: selectedDate,
        startTime: bookingData.slot.startTime,
      })
      toast.success(t('Бронь отправлена менеджеру'))
      closeBooking()
      loadAvailability()
    } catch (error) {
      toast.error(error.response?.data?.message || t('Ошибка бронирования'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleShowReviews = async (studio) => {
    setReviewsData({ show: true, studioName: studio.name, reviews: [], loading: true })
    try {
      const { data } = await reviewsAPI.getPublic({ studioId: studio._id })
      setReviewsData(prev => ({ ...prev, reviews: data, loading: false }))
    } catch {
      toast.error(t('Не удалось загрузить отзывы'))
      setReviewsData(prev => ({ ...prev, loading: false }))
    }
  }

  const handleShowLocations = (studio) => {
    setLocationsData({ show: true, studioName: studio.name, locations: studio.locations || [] })
  }

  const resolvePhotoUrl = (url) => {
    if (!url) return ''
    if (url.startsWith('http')) return url
    return `${API_PUBLIC_URL}${url}`
  }

  const modalBg = {
    position: 'fixed', inset: 0, zIndex: 50,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    padding: '1rem',
    background: 'rgba(0,0,0,0.75)',
    backdropFilter: 'blur(16px)',
  }

  return (
    <section className="space-y-10 py-8">
      {/* Header */}
      <div className="site-fade-up">
        <p className="site-eyebrow">{t('Бронирование')}</p>
        <h1 className="site-title mt-4">{t('Выберите фотостудию и время')}</h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-[var(--site-muted)] md:text-lg">
          {t('Система покажет свободные слоты по студиям. После заявки менеджер свяжется с вами, чтобы подтвердить оплату и детали съемки.')}
        </p>
        <div className="mt-6 h-px max-w-xs bg-gradient-to-r from-[var(--site-accent)] to-transparent opacity-50" />
      </div>

      {/* Filters */}
      <div className="site-card site-fade-up anim-delay-100 flex flex-col gap-8 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex-1 min-w-0">
          <p className="text-xs uppercase tracking-[0.3em] text-[var(--site-muted)] mb-4">{t('Выбор услуги')}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 max-h-[280px] overflow-y-auto pr-2 site-scrollbar">
            {filteredServiceOptions.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => setSelectedService(name)}
                className={`text-left rounded-xl border px-4 py-2.5 text-[10px] uppercase tracking-[0.2em] transition-all duration-250 leading-relaxed ${
                  selectedService === name
                    ? 'border-[color:var(--site-accent)] bg-[rgba(200,165,92,0.12)] text-[var(--site-accent)] shadow-[0_0_14px_rgba(200,165,92,0.2)]'
                    : 'border-[color:var(--site-border)] text-[var(--site-muted)] hover:border-[color:var(--site-accent)] hover:text-[var(--site-accent)]'
                }`}
              >
                {name}
              </button>
            ))}
            {filteredServiceOptions.length === 0 && (
              <p className="text-[10px] text-[var(--site-muted)] italic py-2">{t('Услуги не найдены')}</p>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-6 w-full lg:w-72 shrink-0 lg:border-l border-[var(--site-border)] lg:pl-8">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-[var(--site-muted)] mb-3">{t('Поиск')}</p>
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--site-accent)]" />
              <input
                type="text"
                placeholder={t('Название...')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="site-input w-full" style={{ paddingLeft: '2.75rem', borderRadius: '12px' }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-1">
            <div>
              <p className="text-xs uppercase tracking-[0.3em] text-[var(--site-muted)] mb-3">{t('Дата')}</p>
              <div className="flex items-center gap-3 bg-[rgba(255,255,255,0.03)] border border-[var(--site-border)] rounded-xl px-4 py-2">
                <Calendar className="h-4 w-4 text-[var(--site-accent)] shrink-0" />
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="bg-transparent text-sm text-[var(--site-ink)] focus:outline-none w-full"
                />
              </div>
            </div>

            <div>
              <p className="text-xs uppercase tracking-[0.3em] text-[var(--site-muted)] mb-3">{t('Город')}</p>
              <div className="flex items-center gap-3 bg-[rgba(255,255,255,0.03)] border border-[var(--site-border)] rounded-xl px-4 py-3">
                <MapPin className="h-4 w-4 text-[var(--site-accent)] shrink-0" />
                <select
                  value={selectedCity}
                  onChange={(e) => setSelectedCity(e.target.value)}
                  className="bg-transparent text-sm text-[var(--site-ink)] focus:outline-none w-full appearance-auto"
                  disabled={cityOptions.length === 0}
                >
                  <option value="" className="bg-[#080810]">{t('Все города')}</option>
                  {cityOptions.map(city => (
                    <option key={city} value={city} className="bg-[#080810]">{city}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Studios */}
      {loading ? (
        <div className="flex items-center justify-center gap-3 py-12 text-sm text-[var(--site-muted)]">
          <div className="h-5 w-5 rounded-full border-2 border-[var(--site-accent)] border-t-transparent animate-spin" />
          {t('Загрузка слотов...')}
        </div>
      ) : (
        <div className="space-y-6">
          {filteredAvailability.map((item, idx) => (
            <div
              key={item.studio._id}
              className="site-card site-fade-up"
              style={{ animationDelay: `${idx * 0.1}s` }}
            >
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <p className="font-serif text-2xl italic text-[var(--site-ink)]">{item.studio.name}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-4 text-xs uppercase tracking-[0.28em] text-[var(--site-muted)]">
                    <span className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-[var(--site-accent)]" />
                      {item.studio.city}, {item.studio.address}
                    </span>
                    <span className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-[var(--site-accent)]" />
                      {item.service.duration} {t('мин')}
                    </span>
                    <button 
                      onClick={() => handleShowReviews(item.studio)}
                      className="flex items-center gap-1.5 hover:text-[var(--site-accent)] transition-colors"
                    >
                      <Star className="h-4 w-4" />
                      {t('Отзывы')}
                    </button>
                    {(item.studio.locations && item.studio.locations.length > 0) && (
                      <button 
                        onClick={() => handleShowLocations(item.studio)}
                        className="flex items-center gap-1.5 hover:text-[var(--site-accent)] transition-colors"
                      >
                        <ImageIcon className="h-4 w-4" />
                        {t('Локации')}
                      </button>
                    )}
                  </div>
                </div>
                <div
                  className="text-right"
                  style={{ background: 'rgba(200,165,92,0.08)', border: '1px solid rgba(200,165,92,0.2)', borderRadius: '12px', padding: '8px 16px' }}
                >
                  <p className="text-[10px] uppercase tracking-[0.28em] text-[var(--site-muted)]">{t('Стоимость:')}</p>
                  <p className="mt-0.5 text-lg font-semibold text-[var(--site-accent)]">{item.service.price} ₸</p>
                </div>
              </div>

              {item.slots.length > 0 ? (
                <div className="mt-6 flex flex-wrap gap-2">
                  {item.slots.map((slot) => {
                    const isAvailable = slot.isAvailable !== false
                    return (
                      <button
                        key={`${item.studio._id}-${slot.startTime}`}
                        type="button"
                        onClick={() => handleSlotClick(item, slot)}
                        disabled={!isAvailable}
                        className={`site-slot ${!isAvailable ? 'site-slot-disabled' : ''}`}
                      >
                        {slot.startTime}
                      </button>
                    )
                  })}
                </div>
              ) : (
                <p className="mt-6 text-sm text-[var(--site-muted)]">
                  {t('Нет свободных слотов на выбранную дату.')}
                </p>
              )}
            </div>
          ))}

          {filteredAvailability.length === 0 && availability.length > 0 && (
            <div className="site-card text-center text-sm text-[var(--site-muted)]">
              {t('По вашему запросу ничего не найдено.')}
            </div>
          )}

          {availability.length === 0 && (
            <div className="site-card text-center text-sm text-[var(--site-muted)]">
              {t('По выбранной услуге нет доступных студий.')}
            </div>
          )}
        </div>
      )}

      {/* Auth prompt modal */}
      {showAuthPrompt && (
        <div style={modalBg}>
          <div className="site-card site-scale-in max-w-md w-full text-center">
            <h2 className="font-serif text-2xl italic text-[var(--site-ink)]">
              {t('Нужна авторизация')}
            </h2>
            <p className="mt-3 text-sm text-[var(--site-muted)]">
              {t('Чтобы забронировать слот, войдите или зарегистрируйтесь как клиент.')}
            </p>
            <div className="mt-6 flex flex-col gap-3">
              <Link to="/login" className="site-btn-gold justify-center">
                {t('Войти')}
              </Link>
              <Link to="/register" className="site-btn-outline justify-center">
                {t('Регистрация')}
              </Link>
              <button type="button" onClick={() => setShowAuthPrompt(false)}
                className="text-xs uppercase tracking-[0.28em] text-[var(--site-muted)] hover:text-[var(--site-ink)] transition-colors">
                {t('Закрыть')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Booking modal */}
      {bookingData && (
        <div style={modalBg}>
          <div className="site-card site-scale-in max-w-xl w-full">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="site-eyebrow">{t('Подтверждение')}</p>
                <h2 className="site-title mt-2">{t('Бронирование')}</h2>
              </div>
              <button type="button" onClick={closeBooking}
                className="rounded-full border border-[color:var(--site-border)] p-2 text-[var(--site-muted)] hover:border-[color:var(--site-accent)] hover:text-[var(--site-accent)] transition-all">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-6 h-px bg-gradient-to-r from-[var(--site-accent)] to-transparent opacity-30" />

            <div className="mt-6 space-y-3 text-sm text-[var(--site-muted)]">
              <p><strong className="text-[var(--site-ink)]">{t('Студия:')}</strong> {bookingData.studio.name}</p>
              <p><strong className="text-[var(--site-ink)]">{t('Услуга:')}</strong> {bookingData.service.name}</p>
              <p>
                <strong className="text-[var(--site-ink)]">{t('Дата:')}</strong>{' '}
                {formatDate(selectedDate)} {t('в')} {bookingData.slot.startTime}
              </p>
            </div>

            <form onSubmit={handleBookingSubmit} className="mt-6 space-y-4">
              <p className="text-xs uppercase tracking-[0.3em] text-[var(--site-muted)]">{t('Выберите фотографа')}</p>
              <div className="grid gap-3">
                {photographers.map((ph) => (
                  <label
                    key={ph._id}
                    className={`flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm cursor-pointer transition-all ${
                      selectedPhotographer === ph._id
                        ? 'border-[color:var(--site-accent)] bg-[rgba(200,165,92,0.08)] text-[var(--site-ink)]'
                        : 'border-[color:var(--site-border)] text-[var(--site-muted)] hover:border-[color:var(--site-accent)]'
                    }`}
                  >
                    <input type="radio" name="photographer" value={ph._id}
                      checked={selectedPhotographer === ph._id}
                      onChange={(e) => setSelectedPhotographer(e.target.value)}
                      className="hidden"
                    />
                    <div className={`h-4 w-4 rounded-full border-2 flex items-center justify-center transition-all ${
                      selectedPhotographer === ph._id ? 'border-[var(--site-accent)]' : 'border-[var(--site-border)]'
                    }`}>
                      {selectedPhotographer === ph._id && (
                        <div className="h-2 w-2 rounded-full bg-[var(--site-accent)]" />
                      )}
                    </div>
                    <User className="h-4 w-4" />
                    {ph.name}
                  </label>
                ))}
              </div>

              {photographers.length === 0 && (
                <p className="text-sm text-[var(--site-muted)]">{t('Нет свободных фотографов.')}</p>
              )}

              <button
                type="submit"
                disabled={submitting || photographers.length === 0}
                className="site-btn-gold w-full justify-center mt-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
              >
                {submitting ? (
                  <><div className="h-4 w-4 rounded-full border-2 border-black border-t-transparent animate-spin" />{t('Отправка...')}</>
                ) : (
                  <><CheckCircle className="h-4 w-4" />{t('Отправить бронь')}</>
                )}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Reviews modal */}
      {reviewsData.show && (
        <div style={modalBg}>
          <div className="site-card site-scale-in max-w-2xl w-full max-h-[80vh] flex flex-col">
            <div className="flex items-start justify-between gap-4 shrink-0 pb-4 border-b border-white/10">
              <div>
                <h2 className="site-title text-2xl">{t('Отзывы')}</h2>
                <p className="text-sm text-[var(--site-muted)] mt-1">{reviewsData.studioName}</p>
              </div>
              <button type="button" onClick={() => setReviewsData(prev => ({ ...prev, show: false }))}
                className="rounded-full border border-[color:var(--site-border)] p-2 text-[var(--site-muted)] hover:border-[color:var(--site-accent)] hover:text-[var(--site-accent)] transition-all">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-6 overflow-y-auto site-scrollbar pr-2 flex-1 space-y-4">
              {reviewsData.loading ? (
                <div className="flex items-center justify-center py-12 text-[var(--site-muted)] gap-3">
                  <div className="w-5 h-5 border-2 border-[var(--site-accent)] border-t-transparent rounded-full animate-spin" />
                  {t('Загрузка отзывов...')}
                </div>
              ) : reviewsData.reviews.length > 0 ? (
                reviewsData.reviews.map((review) => (
                  <div key={review._id} className="p-5 rounded-2xl bg-white/5 border border-white/10 relative overflow-hidden">
                    <div className="flex items-start justify-between mb-3 relative z-10">
                      <div>
                        <p className="font-bold text-[var(--site-ink)] flex items-center gap-2">
                          {review.clientName || t('Клиент')}
                        </p>
                        <div className="flex gap-1 mt-1">
                          {[1,2,3,4,5].map(star => (
                            <Star key={star} className={`w-3.5 h-3.5 ${review.rating >= star ? 'fill-[var(--site-accent)] text-[var(--site-accent)]' : 'text-white/20'}`} />
                          ))}
                        </div>
                      </div>
                      <span className="text-xs text-[var(--site-muted)]">
                        {new Date(review.createdAt).toLocaleDateString('ru-RU')}
                      </span>
                    </div>
                    <p className="text-sm text-white/80 leading-relaxed relative z-10 italic">
                      "{review.text}"
                    </p>
                    <div className="mt-4 flex gap-2 relative z-10">
                      {review.reviewType === 'photographer' && (
                        <span className="px-2 py-0.5 text-[10px] uppercase tracking-wider rounded border border-blue-500/30 text-blue-400 bg-blue-500/10">
                          {t('Отзыв фотографу')} {review.photographer?.name ? `(${review.photographer.name})` : ''}
                        </span>
                      )}
                      {review.reviewType === 'studio' && (
                        <span className="px-2 py-0.5 text-[10px] uppercase tracking-wider rounded border border-[var(--site-accent)]/30 text-[var(--site-accent)] bg-[var(--site-accent)]/10">
                          {t('Отзыв студии')}
                        </span>
                      )}
                    </div>
                    <MessageSquare className="absolute -bottom-4 -right-2 w-24 h-24 text-white/5 -rotate-12" />
                  </div>
                ))
              ) : (
                <div className="text-center py-12 text-[var(--site-muted)]">
                  {t('Пока нет отзывов. Будьте первым после посещения!')}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Locations modal */}
      {locationsData.show && (
        <div style={modalBg} className="z-[60]">
          <div className="site-card site-scale-in max-w-4xl w-full max-h-[90vh] flex flex-col p-6 border border-[var(--site-accent)]/20 shadow-[0_0_30px_rgba(200,165,92,0.1)] relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-[var(--site-accent)] opacity-10 rounded-full blur-[80px] pointer-events-none" />
            <div className="absolute bottom-0 left-0 w-64 h-64 bg-[var(--site-accent)] opacity-5 rounded-full blur-[80px] pointer-events-none" />
            
            <div className="flex items-start justify-between gap-4 shrink-0 pb-4 border-b border-white/10 relative z-10">
              <div>
                <h2 className="site-title text-3xl font-serif italic">{t('Локации')}</h2>
                <p className="text-sm text-[var(--site-muted)] mt-1 uppercase tracking-wider">{locationsData.studioName}</p>
              </div>
              <button type="button" onClick={() => setLocationsData(prev => ({ ...prev, show: false }))}
                className="rounded-full border border-[color:var(--site-border)] p-2 text-[var(--site-muted)] hover:border-[color:var(--site-accent)] hover:text-[var(--site-accent)] transition-all bg-[#080810]">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-6 overflow-y-auto site-scrollbar pr-2 flex-1 relative z-10">
              {locationsData.locations.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {locationsData.locations.map((loc) => (
                    <div 
                      key={loc.id} 
                      onClick={() => setLightbox(loc)}
                      className="relative overflow-hidden rounded-2xl border border-white/10 bg-white/5 group aspect-[4/3] shadow-lg cursor-pointer"
                    >
                      {loc.type === 'video' ? (
                        <video
                          src={resolvePhotoUrl(loc.url)}
                          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                          autoPlay
                          muted
                          loop
                          playsInline
                        />
                      ) : (
                        <img
                          src={resolvePhotoUrl(loc.url)}
                          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                          loading="lazy"
                        />
                      )}
                      
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center">
                        <Maximize2 className="w-8 h-8 text-[var(--site-accent)]" />
                      </div>
                      
                      {loc.type === 'video' && (
                        <div className="absolute top-3 left-3 px-3 py-1 bg-black/40 text-white text-[10px] uppercase tracking-[0.2em] rounded backdrop-blur-md border border-white/20">
                          {t('Видео')}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-20 text-[var(--site-muted)]">
                  {t('Локации не загружены.')}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Modal */}
      {lightbox && (
        <div 
          className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-sm flex items-center justify-center p-4 md:p-12 animate-in fade-in duration-300"
          onClick={() => setLightbox(null)}
        >
          <button 
            className="absolute top-6 right-6 p-3 bg-white/10 hover:bg-white/20 rounded-full text-white transition-all"
            onClick={() => setLightbox(null)}
          >
            <X className="w-6 h-6" />
          </button>
          
          <div className="max-w-7xl w-full h-full flex items-center justify-center" onClick={e => e.stopPropagation()}>
            {lightbox.type === 'video' ? (
              <video 
                src={resolvePhotoUrl(lightbox.url)} 
                controls 
                autoPlay 
                className="max-w-full max-h-full rounded-lg shadow-2xl"
              />
            ) : (
              <img 
                src={resolvePhotoUrl(lightbox.url)} 
                alt="Full preview"
                className="max-w-full max-h-full object-contain rounded-lg shadow-2xl"
              />
            )}
          </div>
        </div>
      )}
    </section>
  )
}
