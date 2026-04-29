import { useState, useEffect } from 'react'
import { Navigate, Link } from 'react-router-dom' // Добавил Link
import { ordersAPI, usersAPI, disksAPI, chatAPI } from '../services/api'
import toast from 'react-hot-toast'
import { Calendar, MapPin, Copy } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useLanguage } from '../context/LanguageContext'

const statusOptionsByRole = {
  manager: [],
  photographer: ['not_started', 'in_progress', 'completed', 'cancelled'],
}

const normalizeStatus = (status) => (status || '').toString().toLowerCase()

const formatStatusForApi = (currentStatus, nextStatus) => {
  const normalized = normalizeStatus(nextStatus)
  if (!currentStatus) return normalized
  return currentStatus === currentStatus.toUpperCase()
    ? normalized.toUpperCase()
    : normalized
}

export default function Orders() {
  const { user } = useAuth()
  const { t, language } = useLanguage()
  const isSuperadmin = user?.role === 'superadmin'
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [statusUpdating, setStatusUpdating] = useState({})
  const [paymentUpdating, setPaymentUpdating] = useState({})
  const [availabilityStatus, setAvailabilityStatus] = useState('available')
  const [availabilityLoading, setAvailabilityLoading] = useState(false)
  const [unreadCounts, setUnreadCounts] = useState({})

  useEffect(() => {
    if (isSuperadmin) {
      setLoading(false)
      return
    }
    loadData()
  }, [isSuperadmin])

  useEffect(() => {
    if (user?.role === 'photographer') {
      loadAvailability()
    }
    
    // Опрос непрочитанных сообщений раз в 10 секунд
    const interval = setInterval(loadUnreadCounts, 10000)
    return () => clearInterval(interval)
  }, [user])

  const statusOptions = [
    { value: 'new', label: t('Бронь') },
    { value: 'waiting_payment', label: t('Ожидает оплаты') },
    { value: 'paid', label: t('Оплачено') },
    { value: 'not_started', label: t('Не начат') },
    { value: 'assigned', label: t('Назначен') },
    { value: 'in_progress', label: t('В работе') },
    { value: 'completed', label: t('Выполнен') },
    { value: 'cancelled', label: t('Отменен') },
    { value: 'archived', label: t('Архивирован') },
  ]

  const paymentStatusOptions = [
    { value: 'waiting_payment', label: t('Ожидает оплаты') },
    { value: 'paid', label: t('Оплачено') },
    { value: 'cancelled', label: t('Отменено') },
  ]

  const getStatusOptionsForRole = (role, currentStatus) => {
    const allowed = statusOptionsByRole[role]
    if (!allowed) return statusOptions
    const filtered = statusOptions.filter((option) => allowed.includes(option.value))
    const normalizedCurrent = normalizeStatus(currentStatus)
    if (!normalizedCurrent || allowed.includes(normalizedCurrent)) return filtered
    const currentOption = statusOptions.find((option) => option.value === normalizedCurrent)
    if (!currentOption) return filtered
    return [{ ...currentOption, disabled: true }, ...filtered]
  }

  const loadAvailability = async () => {
    try {
      const { data } = await usersAPI.getById(user.id)
      setAvailabilityStatus(data.availabilityStatus || 'available')
    } catch (error) {
      toast.error(t('Не удалось загрузить статус'))
    }
  }

  const updateAvailability = async (status) => {
    setAvailabilityLoading(true)
    try {
      await usersAPI.updateAvailability({ status })
      setAvailabilityStatus(status)
      toast.success(t('Статус обновлен'))
    } catch (error) {
      toast.error(t('Ошибка обновления статуса'))
    } finally {
      setAvailabilityLoading(false)
    }
  }

  const loadUnreadCounts = async () => {
    try {
      const { data } = await chatAPI.getUnreadCounts()
      setUnreadCounts(data)
    } catch (err) {}
  }

  const loadData = async () => {
    setLoading(true)
    try {
      loadUnreadCounts()
      const { data } = await ordersAPI.getAll()
      setOrders(data)
    } catch (error) {
      toast.error(t('Ошибка загрузки данных'))
    } finally {
      setLoading(false)
    }
  }

  const handleCopyShareLink = async (orderId) => {
    const toastId = toast.loading(t('Получение ссылки...'))
    try {
      const { data } = await disksAPI.getByOrder(orderId)
      const link = `${window.location.origin}/disk/${data.slug}`
      navigator.clipboard.writeText(link)
      toast.success(t('Ссылка скопирована'), { id: toastId })
    } catch (error) {
      toast.error(t('Ошибка при получении ссылки'), { id: toastId })
    }
  }

  const getStatusColor = (status) => {
    const normalized = normalizeStatus(status)
    const colors = {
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
    return colors[normalized] || 'bg-gray-100 text-gray-800'
  }

  const getStatusText = (status) => {
    const normalized = normalizeStatus(status)
    const statusMap = {
      new: t('Бронь'),
      waiting_payment: t('Ожидает оплаты'),
      paid: t('Оплачено'),
      not_started: t('Не начат'),
      assigned: t('Назначен'),
      in_progress: t('В работе'),
      completed: t('Выполнен'),
      cancelled: t('Отменен'),
      archived: t('Архивирован'),
    }
    return statusMap[normalized] || status
  }

  const getPaymentStatusColor = (status) => {
    const normalized = normalizeStatus(status)
    const colors = {
      waiting_payment: 'bg-amber-100 text-amber-800',
      paid: 'bg-emerald-100 text-emerald-800',
      cancelled: 'bg-red-100 text-red-800',
    }
    return colors[normalized] || 'bg-gray-100 text-gray-800'
  }

  const getPaymentStatusText = (status) => {
    const normalized = normalizeStatus(status)
    const statusMap = {
      waiting_payment: t('Ожидает оплаты'),
      paid: t('Оплачено'),
      cancelled: t('Отменено'),
    }
    return statusMap[normalized] || status
  }

  const handleStatusChange = async (orderId, nextStatus, currentStatus) => {
    const statusForApi = formatStatusForApi(currentStatus, nextStatus)
    const previousOrder = orders.find((o) => o._id === orderId)
    const previousStatus = previousOrder?.status

    setOrders((prev) => prev.map((order) => (
      order._id === orderId ? { ...order, status: statusForApi } : order
    )))
    setStatusUpdating((prev) => ({ ...prev, [orderId]: true }))

    try {
      await ordersAPI.update(orderId, { status: statusForApi })
      toast.success(t('Статус обновлен'))
    } catch (error) {
      if (previousStatus) {
        setOrders((prev) => prev.map((order) => (
          order._id === orderId ? { ...order, status: previousStatus } : order
        )))
      }
      toast.error(error.response?.data?.message || t('Ошибка обновления статуса'))
    } finally {
      setStatusUpdating((prev) => ({ ...prev, [orderId]: false }))
    }
  }

  const handlePaymentStatusChange = async (orderId, nextStatus, currentStatus) => {
    const statusForApi = formatStatusForApi(currentStatus, nextStatus)
    const previousOrder = orders.find((o) => o._id === orderId)
    const previousPaymentStatus = previousOrder?.paymentStatus

    setOrders((prev) => prev.map((order) => {
      if (order._id !== orderId) return order
      const nextPayment = normalizeStatus(statusForApi)
      const currentOrderStatus = normalizeStatus(order.status)
      const shouldSetNotStarted = nextPayment === 'paid' && ['', 'waiting_payment', 'paid'].includes(currentOrderStatus)
      const nextStatusValue = nextPayment === 'cancelled'
        ? 'cancelled'
        : shouldSetNotStarted
          ? 'not_started'
          : null

      return {
        ...order,
        paymentStatus: statusForApi,
        ...(nextStatusValue ? { status: nextStatusValue } : {}),
      }
    }))
    setPaymentUpdating((prev) => ({ ...prev, [orderId]: true }))

    try {
      await ordersAPI.update(orderId, { paymentStatus: statusForApi })
      toast.success(t('Статус оплаты обновлен'))
    } catch (error) {
      if (previousPaymentStatus) {
        setOrders((prev) => prev.map((order) => (
          order._id === orderId ? { ...order, paymentStatus: previousPaymentStatus } : order
        )))
      }
      toast.error(error.response?.data?.message || t('Ошибка обновления оплаты'))
    } finally {
      setPaymentUpdating((prev) => ({ ...prev, [orderId]: false }))
    }
  }

  if (isSuperadmin) return <Navigate to="/admin" replace />
  if (loading) return <div className="text-center py-8">{t('Загрузка...')}</div>

  const canUpdateStatus = ['superadmin', 'photographer', 'director'].includes(user?.role)
  const canUpdatePaymentStatus = ['superadmin', 'manager', 'director'].includes(user?.role)

  return (
    <div>
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-gray-900">{t('Заказы')}</h1>
      </div>

      {user?.role === 'photographer' && (
        <div className="card mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm text-gray-500">{t('Статус доступности')}</p>
            <p className="text-lg font-semibold text-gray-900">
              {availabilityStatus === 'available' ? t('Доступен') : t('Недоступен')}
            </p>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => updateAvailability('available')}
              disabled={availabilityLoading}
              className={`btn ${availabilityStatus === 'available' ? 'btn-primary' : 'btn-secondary'}`}
            >
              {t('Доступен')}
            </button>
            <button
              type="button"
              onClick={() => updateAvailability('unavailable')}
              disabled={availabilityLoading}
              className={`btn ${availabilityStatus === 'unavailable' ? 'btn-primary' : 'btn-secondary'}`}
            >
              {t('Недоступен')}
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6">
        {orders.map((order) => {
          const normalizedStatus = normalizeStatus(order.status)
          const isManagerStatusLocked = user?.role === 'manager'
          const isManagerReadOnly = user?.role === 'manager' && normalizedStatus === 'in_progress'
          
          return (
            <div key={order._id} className="card">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="text-xl font-semibold text-gray-900 mb-2">{order.service?.name || order.serviceName}</h3>
                  <div className="flex flex-wrap gap-2">
                    <span className={`inline-block px-3 py-1 text-xs font-medium rounded-full ${getStatusColor(order.status)}`}>
                      {getStatusText(order.status)}
                    </span>
                    <span className={`inline-block px-3 py-1 text-xs font-medium rounded-full ${getPaymentStatusColor(order.paymentStatus || 'waiting_payment')}`}>
                      {getPaymentStatusText(order.paymentStatus || 'waiting_payment')}
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-bold text-primary-600">{order.price} ₸</div>
                </div>
              </div>

              <div className="mb-4 flex flex-wrap items-center gap-4">
                {canUpdateStatus && (
                  <div className="flex items-center gap-3">
                    <span className="text-xs uppercase tracking-[0.28em] text-[color:var(--site-muted)]">{t('Статус')}</span>
                    <select
                      value={normalizeStatus(order.status) || 'new'}
                      onChange={(e) => handleStatusChange(order._id, e.target.value, order.status)}
                      className="rounded-full border border-[color:var(--site-border)] bg-[color:var(--site-paper-solid)] px-4 py-2 text-xs uppercase tracking-[0.2em] text-[color:var(--site-ink)] outline-none cursor-pointer hover:border-[color:var(--site-accent)] transition-colors"
                      disabled={statusUpdating[order._id] || isManagerStatusLocked}
                    >
                      {getStatusOptionsForRole(user?.role, order.status).map((option) => (
                        <option key={option.value} value={option.value} disabled={option.disabled} className="bg-[#0e0e16] text-[#f0ede8]">
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* ИСПРАВЛЕННАЯ КНОПКА: Перевел на Link и исправил путь */}
                {user?.role === 'photographer' && (
                  <>
                    <Link
                      to={`/admin/disk/${order._id}`}
                      className="btn btn-secondary px-6 py-2 flex items-center justify-center text-xs uppercase tracking-widest relative"
                    >
                      {t('Диск / Результаты')}
                      {unreadCounts[order._id] > 0 && (
                        <span className="absolute -top-2 -right-2 w-5 h-5 bg-red-500 text-white text-[10px] flex items-center justify-center rounded-full border-2 border-[#0e0e16] animate-pulse">
                          {unreadCounts[order._id]}
                        </span>
                      )}
                    </Link>
                    <button
                      onClick={() => handleCopyShareLink(order._id)}
                      className="btn btn-secondary px-4 py-2 flex items-center justify-center border-none bg-white/5 hover:bg-white/10"
                      title={t('Копировать ссылку')}
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>

              {canUpdatePaymentStatus && (
                <div className="mb-4 flex flex-wrap items-center gap-3">
                  <span className="text-xs uppercase tracking-[0.28em] text-[color:var(--site-muted)]">{t('Оплата')}</span>
                  <select
                    value={normalizeStatus(order.paymentStatus) || 'waiting_payment'}
                    onChange={(e) => handlePaymentStatusChange(order._id, e.target.value, order.paymentStatus)}
                    className="rounded-full border border-[color:var(--site-border)] bg-[color:var(--site-paper-solid)] px-4 py-2 text-xs uppercase tracking-[0.2em] text-[color:var(--site-ink)] outline-none cursor-pointer"
                    disabled={paymentUpdating[order._id] || isManagerReadOnly}
                  >
                    {paymentStatusOptions.map((option) => (
                      <option key={option.value} value={option.value} className="bg-[#0e0e16] text-[#f0ede8]">
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-gray-600">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4" />
                  <span>
                    {new Date(order.date).toLocaleDateString(language === 'kk' ? 'kk-KZ' : 'ru-RU', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })}
                    {order.startTime && (
                      <> • {order.startTime} – {order.endTime}</>
                    )}
                  </span>
                </div>
                {order.studio && (
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4" />
                    <span>{order.studio.name} — {order.studio.address}</span>
                  </div>
                )}
                {order.client && (
                  <div className="flex items-start gap-2">
                    <span className="font-medium">{t('Клиент:')}</span>
                    <span>
                      {order.client.name} ({order.client.email})
                      {order.client.phone && (
                        <span className="mt-1 block text-gray-500">
                          {t('Тел:')}{' '}
                          <a href={`tel:${order.client.phone}`} className="text-primary-600 hover:underline">{order.client.phone}</a>
                        </span>
                      )}
                    </span>
                  </div>
                )}
                {order.photographer && (
                  <div className="flex items-start gap-2">
                    <span className="font-medium">{t('Фотограф:')}</span>
                    <span>{order.photographer.name}</span>
                  </div>
                )}
              </div>

              {order.comment && (
                <div className="mt-4 p-3 bg-gray-50 rounded-lg">
                  <p className="text-sm text-gray-700">{order.comment}</p>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {orders.length === 0 && (
        <div className="text-center py-12 text-gray-500">
          {t('Заказов пока нет.')}
        </div>
      )}
    </div>
  )
}