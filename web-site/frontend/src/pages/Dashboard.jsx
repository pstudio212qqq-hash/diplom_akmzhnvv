import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'
import { ordersAPI, servicesAPI, usersAPI, reviewsAPI } from '../services/api'
import { Camera, Users, ShoppingBag, Star, Briefcase, Plus, ArrowRight } from 'lucide-react'
import { useLanguage } from '../context/LanguageContext'

export default function Dashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { t, language } = useLanguage()
  const isSuperadmin = user?.role === 'superadmin'
  const [stats, setStats] = useState({
    orders: 0,
    clients: 0,
    photographers: 0,
    services: 0,
  })
  const [recentOrders, setRecentOrders] = useState([])
  const [recentServices, setRecentServices] = useState([])
  const [recentReviews, setRecentReviews] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadDashboardData()
  }, [])

  const loadDashboardData = async () => {
    try {
      const ordersPromise = isSuperadmin
        ? Promise.resolve({ data: [] })
        : ordersAPI.getAll()
      const [ordersRes, servicesRes, reviewsRes] = await Promise.all([
        ordersPromise,
        servicesAPI.getAll(),
        reviewsAPI.getAll()
      ])

      // Загружаем пользователей только для админа
      let users = []
      if (user?.role === 'superadmin') {
        const usersRes = await usersAPI.getAll()
        users = usersRes.data
      }

      const orders = ordersRes.data
      const services = servicesRes.data
      const reviews = reviewsRes?.data || []
      setRecentReviews(reviews.slice(0, 5))

      setStats({
        orders: orders.length,
        clients: users.filter(u => u.role === 'client').length,
        photographers: users.filter(u => u.role === 'photographer').length,
        services: services.filter(s => s.isActive).length,
      })

      if (!isSuperadmin) {
        setRecentOrders(orders.slice(0, 5))
      } else {
        setRecentOrders([])
      }

      // Последние 4 услуги для админа
      if (user?.role === 'superadmin' || user?.role === 'director') {
        setRecentServices(services.slice(0, 4))
      }
    } catch (error) {
      console.error('Ошибка загрузки данных:', error)
    } finally {
      setLoading(false)
    }
  }

  const getStatusColor = (status) => {
    const normalized = (status || '').toString().toLowerCase()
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
    const normalized = (status || '').toString().toLowerCase()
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

  if (loading) {
    return <div className="text-center py-8">{t('Загрузка...')}</div>
  }

  return (
    <div>
      <h1 className="text-3xl font-bold text-gray-900 mb-2">{t('Дашборд')}</h1>
      <p className="text-gray-600 mb-8">{t('Добро пожаловать, {name}!', { name: user?.name || '' })}</p>

      {/* Статистика */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {!isSuperadmin && (
          <StatCard
            title={t('Всего заказов')}
            value={stats.orders}
            icon={<ShoppingBag />}
            color="bg-primary-600"
            onClick={() => navigate('/admin/orders')}
          />
        )}
        {user?.role === 'superadmin' && (
          <>
            <StatCard
              title={t('Клиентов')}
              value={stats.clients}
              icon={<Users />}
              color="bg-primary-700"
            />
            <StatCard
              title={t('Фотографов')}
              value={stats.photographers}
              icon={<Camera />}
              color="bg-primary-800"
            />
          </>
        )}
        <StatCard
          title={t('Активных услуг')}
          value={stats.services}
          icon={<Briefcase />}
          color="bg-primary-700"
          onClick={() => navigate('/admin/services')}
        />
      </div>

      {/* Услуги для админа */}
      {(user?.role === 'superadmin' || user?.role === 'director') && (
        <div className="mb-8">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-semibold text-gray-900">{t('Управление услугами')}</h2>
            <button
              onClick={() => navigate('/admin/services')}
              className="text-primary-600 hover:text-primary-700 flex items-center gap-1 text-sm font-medium"
            >
              {t('Все услуги')}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {recentServices.map((service) => (
              <div
                key={service._id}
                className="card hover:shadow-lg transition-shadow cursor-pointer"
                onClick={() => navigate('/admin/services')}
              >
                <div className="flex justify-between items-start mb-2">
                    <h3 className="font-semibold text-gray-900">{service.name}</h3>
                  {!service.isActive && (
                    <span className="px-2 py-1 text-xs bg-gray-200 text-gray-600 rounded">
                      {t('Неактивна')}
                    </span>
                  )}
                </div>
                <p className="text-2xl font-bold text-primary-600 mb-1">{service.price} ₸</p>
                <p className="text-xs text-gray-500">{service.duration} {t('мин')}</p>
              </div>
            ))}

            {/* Кнопка добавить услугу */}
            <div
              className="card border-2 border-dashed border-gray-300 hover:border-primary-400 hover:bg-primary-50 transition-all cursor-pointer flex items-center justify-center"
              onClick={() => navigate('/admin/services')}
            >
              <div className="text-center">
                <Plus className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                <p className="text-sm text-gray-600 font-medium">{t('Добавить услугу')}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Последние заказы */}
      {!isSuperadmin && (
        <div className="card">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-semibold text-gray-900">{t('Последние заказы')}</h2>
            <button
              onClick={() => navigate('/admin/orders')}
              className="text-primary-600 hover:text-primary-700 flex items-center gap-1 text-sm font-medium"
            >
              {t('Все заказы')}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {recentOrders.length > 0 ? (
            <div className="space-y-3">
              {recentOrders.map((order) => (
                <div
                  key={order._id}
                  className="p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
                  onClick={() => navigate('/admin/orders')}
                >
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <h3 className="font-semibold text-gray-900">{order.service?.name || order.serviceName}</h3>
                      <p className="text-sm text-gray-600">
                        {new Date(order.date).toLocaleDateString(language === 'kk' ? 'kk-KZ' : 'ru-RU')}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-primary-600">{order.price} ₸</p>
                      <span className={`inline-block mt-1 px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(order.status)}`}>
                        {getStatusText(order.status)}
                      </span>
                    </div>
                  </div>
                  {order.client && (
                    <p className="text-xs text-gray-500">
                      {t('Клиент:')} {order.client.name}
                    </p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <ShoppingBag className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500 mb-4">{t('Заказов пока нет')}</p>
            </div>
          )}
        </div>
      )}

      {/* Отзывы */}
      <div className="card mt-8">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-semibold text-gray-900">{t('Последние отзывы')}</h2>
        </div>
        {recentReviews.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2">
            {recentReviews.map((review) => (
              <div key={review._id} className="p-4 bg-gray-50 rounded-lg">
                <div className="flex justify-between items-start mb-2">
                  <div className="flex text-yellow-400">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star key={star} className={`w-4 h-4 ${review.rating >= star ? 'fill-current' : 'text-gray-300'}`} />
                    ))}
                  </div>
                  <span className="text-xs text-gray-500">
                    {new Date(review.createdAt).toLocaleDateString(language === 'kk' ? 'kk-KZ' : 'ru-RU')}
                  </span>
                </div>
                <p className="text-sm text-gray-800 mb-2">{review.text}</p>
                {review.disk && (
                  <p className="text-xs text-[var(--site-accent)]">
                    {t('Проект:')} {review.disk.title}
                  </p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <Star className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500 mb-4">{t('Пока нет отзывов')}</p>
          </div>
        )}
      </div>
    </div>
  )
}

function StatCard({ title, value, icon, color, onClick }) {
  return (
    <div
      className={`card ${onClick ? 'cursor-pointer hover:shadow-lg transition-shadow' : ''}`}
      onClick={onClick}
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-600">{title}</p>
          <p className="text-3xl font-bold text-gray-900 mt-2">{value}</p>
        </div>
        <div className={`p-4 rounded-lg ${color} text-white`}>
          {icon}
        </div>
      </div>
    </div>
  )
}
