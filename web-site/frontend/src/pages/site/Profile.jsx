import { useEffect, useMemo, useState } from 'react'
import { Navigate, Link } from 'react-router-dom'
import { Calendar, Clock, MapPin, User, MessageSquare } from 'lucide-react' // Добавили MessageSquare
import toast from 'react-hot-toast'
import { useAuth } from '../../context/AuthContext'
import { ordersAPI, usersAPI, chatAPI } from '../../services/api'
import { useLanguage } from '../../context/LanguageContext'
import Chat from '../../components/Chat' // Подключаем компонент Чата

const normalizeStatus = (value) => (value || '').toString().toLowerCase()

const statusColorMap = {
  new: 'bg-primary-100 text-primary-800',
  waiting_payment: 'bg-amber-100 text-amber-800',
  paid: 'bg-emerald-100 text-emerald-800',
  not_started: 'bg-stone-100 text-stone-800',
  assigned: 'bg-yellow-100 text-yellow-800',
  in_progress: 'bg-orange-100 text-orange-800',
  completed: 'bg-green-100 text-green-800',
  cancelled: 'bg-red-100 text-red-800',
  archived: 'bg-stone-100 text-stone-800',
}

const formatTimeRange = (startTime, endTime) => {
  if (!startTime) return '—'
  if (!endTime) return startTime
  return `${startTime} - ${endTime}`
}

export default function Profile() {
  const { user } = useAuth()
  const { t, language } = useLanguage()
  const [profile, setProfile] = useState(null)
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  
  // Добавили стейт для отслеживания, какой чат сейчас открыт
  const [activeChatId, setActiveChatId] = useState(null) 
  const [unreadCounts, setUnreadCounts] = useState({})

  const statusLabelMap = {
    new: t('Отправлено'),
    waiting_payment: t('В рассмотрении'),
    paid: t('Принято'),
    not_started: t('Не начат'),
    assigned: t('Принято'),
    in_progress: t('В работе'),
    completed: t('Выполнено'),
    cancelled: t('Отменено'),
    archived: t('Архив'),
  }

  const formatDate = (value) => {
    if (!value) return '—'
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return value
    const locale = language === 'kk' ? 'kk-KZ' : 'ru-RU'
    return date.toLocaleDateString(locale)
  }

  useEffect(() => {
    if (!user) return
    const loadData = async () => {
      setLoading(true)
      try {
        const [userResponse, ordersResponse] = await Promise.all([
          usersAPI.getById(user.id),
          ordersAPI.getAll(),
        ])
        setProfile(userResponse.data)
        setOrders(ordersResponse.data || [])
      } catch (error) {
        toast.error(t('Не удалось загрузить профиль'))
      } finally {
        setLoading(false)
      }
    }

    const loadUnread = async () => {
      try {
        const { data } = await chatAPI.getUnreadCounts()
        setUnreadCounts(data)
      } catch (err) {}
    }

    loadData()
    loadUnread()
    
    const interval = setInterval(loadUnread, 10000)
    return () => clearInterval(interval)
  }, [user])

  const summary = useMemo(() => {
    const base = { sent: 0, review: 0, accepted: 0 }
    return orders.reduce((acc, order) => {
      const status = normalizeStatus(order.status)
      if (status === 'new') {
        acc.sent += 1
      } else if (status === 'waiting_payment') {
        acc.review += 1
      } else if (['paid', 'not_started', 'assigned', 'in_progress', 'completed'].includes(status)) {
        acc.accepted += 1
      }
      return acc
    }, base)
  }, [orders])

  if (!user) {
    return <Navigate to="/login" />
  }

  if (user.role !== 'client') {
    return <Navigate to="/admin" />
  }

  return (
    <div className="space-y-12">
      <section>
        <p className="site-eyebrow">StudioFlow</p>
        <h1 className="site-title mt-4">{t('Профиль клиента')}</h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-[var(--site-muted)] md:text-lg">
          {t('Здесь собрана ваша информация и текущие заявки на бронирование.')}
        </p>
      </section>

      {loading ? (
        <div className="text-sm text-[var(--site-muted)]">{t('Загрузка данных...')}</div>
      ) : (
        <>
          <section className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
            <div className="site-card space-y-4">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[color:var(--site-border)] bg-white">
                  <User className="h-5 w-5 text-[var(--site-ink)]" />
                </div>
                <div>
                  <p className="text-sm uppercase tracking-[0.28em] text-[var(--site-muted)]">{t('Клиент')}</p>
                  <p className="font-serif text-2xl italic text-[var(--site-ink)]">
                    {profile?.name || user.name}
                  </p>
                </div>
              </div>
              <div className="grid gap-3 text-sm text-[var(--site-muted)]">
                <div className="flex items-center justify-between border-b border-[color:var(--site-border)] pb-2">
                  <span>{t('Email')}</span>
                  <span className="text-[var(--site-ink)]">{profile?.email || user.email}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>{t('Телефон')}</span>
                  <span className="text-[var(--site-ink)]">{profile?.phone || '—'}</span>
                </div>
              </div>
              <div className="pt-2">
                <Link
                  to="/booking"
                  className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.3em] text-[var(--site-ink)] border-b border-[color:var(--site-ink)] pb-1"
                >
                  {t('Новая бронь')}
                </Link>
              </div>
            </div>

            <div className="site-card space-y-6">
              <p className="text-xs uppercase tracking-[0.3em] text-[var(--site-muted)]">{t('Статусы заявок')}</p>
              <div className="grid gap-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[var(--site-muted)]">{t('Отправлено')}</span>
                  <span className="text-[var(--site-ink)]">{summary.sent}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[var(--site-muted)]">{t('В рассмотрении')}</span>
                  <span className="text-[var(--site-ink)]">{summary.review}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[var(--site-muted)]">{t('Принято')}</span>
                  <span className="text-[var(--site-ink)]">{summary.accepted}</span>
                </div>
              </div>
            </div>
          </section>

          <section className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl italic text-[var(--site-ink)]">{t('Мои брони')}</h2>
              <span className="text-xs uppercase tracking-[0.3em] text-[var(--site-muted)]">
                {t('Всего: {count}', { count: orders.length })}
              </span>
            </div>

            {orders.length === 0 ? (
              <div className="site-card text-sm text-[var(--site-muted)]">
                {t('Пока нет активных заявок. Выберите студию и отправьте бронь.')}
              </div>
            ) : (
              <div className="space-y-4">
                {orders.map((order) => {
                  const normalized = normalizeStatus(order.status)
                  const statusLabel = statusLabelMap[normalized] || order.status || '—'
                  const statusClass = statusColorMap[normalized] || 'bg-gray-100 text-gray-800'
                  
                  return (
                    <div key={order._id} className="site-card flex flex-col transition-all">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <p className="font-serif text-xl italic text-[var(--site-ink)]">
                            {order.service?.name || order.serviceName || t('Фотосессия')}
                          </p>
                          <div className="mt-2 flex flex-wrap items-center gap-4 text-xs uppercase tracking-[0.28em] text-[var(--site-muted)]">
                            <span className="flex items-center gap-2">
                              <MapPin className="h-4 w-4" />
                              {order.studio?.name || t('Студия')}{order.studio?.city ? `, ${order.studio.city}` : ''}
                            </span>
                            <span className="flex items-center gap-2">
                              <Calendar className="h-4 w-4" />
                              {formatDate(order.date)}
                            </span>
                            <span className="flex items-center gap-2">
                              <Clock className="h-4 w-4" />
                              {formatTimeRange(order.startTime, order.endTime)}
                            </span>
                          </div>
                          {order.photographer?.name && (
                            <p className="mt-3 text-sm text-[var(--site-muted)]">
                              {t('Фотограф:')}{' '}
                              <span className="text-[var(--site-ink)]">{order.photographer.name}</span>
                            </p>
                          )}
                        </div>
                        
                        <div className="flex flex-col items-end gap-3">
                          <span className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${statusClass}`}>
                            {statusLabel}
                          </span>
                          
                          {/* Кнопка открытия/закрытия чата */}
                          <button
                            onClick={() => setActiveChatId(activeChatId === order._id ? null : order._id)}
                            className="flex items-center gap-2 text-xs uppercase tracking-widest text-[var(--site-accent)] hover:opacity-80 transition-opacity relative"
                          >
                            <div className="relative">
                              <MessageSquare className="h-4 w-4" />
                              {unreadCounts[order._id] > 0 && activeChatId !== order._id && (
                                <span className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 bg-red-500 text-white text-[8px] flex items-center justify-center rounded-full animate-pulse">
                                  {unreadCounts[order._id]}
                                </span>
                              )}
                            </div>
                            {activeChatId === order._id ? t('Скрыть чат') : t('Чат с фотографом')}
                          </button>
                        </div>
                      </div>

                      {/* Блок чата, который появляется по клику */}
                      {activeChatId === order._id && (
                        <div className="mt-6 border-t border-[color:var(--site-border)] pt-6 anim-fade-in">
                          <h3 className="text-sm uppercase tracking-widest text-[var(--site-muted)] mb-4">
                            {t('Диалог с фотографом')}
                          </h3>
                          {/* Вызываем наш компонент, передаем ему ID именно этого заказа */}
                          <Chat orderId={order._id} />
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}