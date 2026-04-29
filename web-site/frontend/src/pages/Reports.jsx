import { useEffect, useMemo, useState } from 'react'
import { Navigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Download, RefreshCw } from 'lucide-react'
import { reportsAPI } from '../services/api'
import { useLanguage } from '../context/LanguageContext'
import { useAuth } from '../context/AuthContext'

const statusOptions = [
  { value: '', label: 'Все' },
  { value: 'new', label: 'Бронь' },
  { value: 'waiting_payment', label: 'Ожидает оплаты' },
  { value: 'paid', label: 'Оплачено' },
  { value: 'not_started', label: 'Не начат' },
  { value: 'assigned', label: 'Назначен' },
  { value: 'in_progress', label: 'В работе' },
  { value: 'completed', label: 'Выполнен' },
  { value: 'cancelled', label: 'Отменен' },
  { value: 'archived', label: 'Архивирован' },
]

const normalizeStatus = (value) => (value || '').toString().toLowerCase()

const formatMonthLabel = (value) => {
  if (!value) return value
  const parts = value.split('-')
  return parts.length === 2 ? `${parts[1]}.${parts[0].slice(-2)}` : value
}

export default function Reports() {
  const { user } = useAuth()
  const { t, language } = useLanguage()
  const isSuperadmin = user?.role === 'superadmin'
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [statistics, setStatistics] = useState(null)
  const [statsLoading, setStatsLoading] = useState(false)
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    status: '',
  })

  const currencyFormat = useMemo(() => (
    new Intl.NumberFormat(language === 'kk' ? 'kk-KZ' : 'ru-RU', {
      style: 'currency',
      currency: 'KZT',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    })
  ), [language])

  useEffect(() => {
    if (isSuperadmin) {
      setLoading(false)
      return
    }
    loadSummary()
  }, [isSuperadmin])

  const loadSummary = async () => {
    setLoading(true)
    try {
      const { data } = await reportsAPI.getSummary()
      setSummary(data)
    } catch (error) {
      toast.error(t('Ошибка загрузки данных'))
    } finally {
      setLoading(false)
    }
  }

  const loadStatistics = async () => {
    setStatsLoading(true)
    try {
      const params = {}
      if (filters.startDate) params.startDate = filters.startDate
      if (filters.endDate) params.endDate = filters.endDate
      if (filters.status) params.status = filters.status
      const { data } = await reportsAPI.getStatistics(params)
      setStatistics(data)
    } catch (error) {
      toast.error(t('Ошибка загрузки данных'))
    } finally {
      setStatsLoading(false)
    }
  }

  const handleExport = async (format) => {
    try {
      const response = format === 'pdf'
        ? await reportsAPI.exportPDF()
        : await reportsAPI.exportCSV()
      const blob = new Blob([response.data], {
        type: format === 'pdf' ? 'application/pdf' : 'text/csv;charset=utf-8',
      })
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `studioflow-report-${Date.now()}.${format}`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
    } catch (error) {
      toast.error(t('Ошибка загрузки отчета'))
    }
  }

  const statusLabelMap = useMemo(() => {
    return statusOptions.reduce((acc, option) => {
      acc[option.value] = t(option.label)
      return acc
    }, {})
  }, [t])

  const statusColors = {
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

  if (isSuperadmin) {
    return <Navigate to="/admin" replace />
  }

  return (
    <div>
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">{t('Отчеты и Аналитика')}</h1>
          <p className="text-gray-500">{t('Статистика заказов')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={loadSummary}
            className="btn btn-secondary flex items-center gap-2"
            disabled={loading}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            {t('Обновить')}
          </button>
          <button
            onClick={() => handleExport('pdf')}
            className="btn btn-primary flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            {t('Скачать PDF')}
          </button>
          <button
            onClick={() => handleExport('csv')}
            className="btn btn-secondary flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            {t('Скачать CSV')}
          </button>
        </div>
      </div>

      {loading && (
        <div className="card text-gray-500">{t('Загрузка данных...')}</div>
      )}

      {!loading && summary && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mb-8">
            <div className="card">
              <p className="text-sm text-gray-500">{t('Всего заказов')}</p>
              <p className="text-3xl font-semibold mt-2">{summary.totalOrders ?? 0}</p>
            </div>
            <div className="card">
              <p className="text-sm text-gray-500">{t('Общий доход')}</p>
              <p className="text-3xl font-semibold mt-2">
                {currencyFormat.format(summary.totalRevenue ?? 0)}
              </p>
            </div>
            <div className="card">
              <p className="text-sm text-gray-500">{t('Средний чек')}</p>
              <p className="text-3xl font-semibold mt-2">
                {currencyFormat.format(summary.avgOrderPrice ?? 0)}
              </p>
            </div>
            <div className="card">
              <p className="text-sm text-gray-500">{t('Завершенность')}</p>
              <p className="text-3xl font-semibold mt-2">
                {(summary.completionRate ?? 0).toFixed(1)}%
              </p>
            </div>
            <div className="card">
              <p className="text-sm text-gray-500">{t('Клиентов')}</p>
              <p className="text-3xl font-semibold mt-2">
                {summary.userStats?.client ?? 0}
              </p>
            </div>
            <div className="card">
              <p className="text-sm text-gray-500">{t('Фотографов')}</p>
              <p className="text-3xl font-semibold mt-2">
                {summary.userStats?.photographer ?? 0}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-8">
            <div className="card">
              <h2 className="text-lg font-semibold mb-4">{t('Динамика заказов')}</h2>
              {summary.ordersByMonth?.length ? (
                <div className="space-y-3">
                  {summary.ordersByMonth.map((item) => {
                    const maxCount = Math.max(
                      ...summary.ordersByMonth.map((entry) => entry.count || 0),
                      1
                    )
                    const width = Math.max(6, ((item.count || 0) / maxCount) * 100)
                    return (
                      <div key={item.month} className="flex items-center gap-3">
                        <div className="w-16 text-xs text-gray-500">{formatMonthLabel(item.month)}</div>
                        <div className="flex-1 h-2 rounded-full bg-gray-100">
                          <div
                            className="h-2 rounded-full bg-gray-900"
                            style={{ width: `${width}%` }}
                          />
                        </div>
                        <div className="text-xs text-gray-500">{item.count ?? 0}</div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <p className="text-sm text-gray-500">{t('Нет данных для отображения')}</p>
              )}
            </div>

            <div className="card">
              <h2 className="text-lg font-semibold mb-4">{t('Распределение заказов по статусам')}</h2>
              {summary.ordersByStatus ? (
                <div className="space-y-3">
                  {Object.entries(summary.ordersByStatus).map(([status, count]) => {
                    const total = Object.values(summary.ordersByStatus).reduce((sum, val) => sum + val, 0) || 1
                    const percent = (count / total) * 100
                    return (
                      <div key={status}>
                        <div className="flex items-center justify-between text-sm mb-1">
                          <span className="text-gray-600">{statusLabelMap[status] || status}</span>
                          <span className="text-gray-500">{count}</span>
                        </div>
                        <div className="h-2 rounded-full bg-gray-100">
                          <div
                            className="h-2 rounded-full bg-gray-900"
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <p className="text-sm text-gray-500">{t('Нет данных для отображения')}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-8">
            <div className="card">
              <h2 className="text-lg font-semibold mb-4">{t('Топ фотографов по заказам')}</h2>
              {summary.topPhotographersByOrders?.length ? (
                <div className="space-y-3">
                  {summary.topPhotographersByOrders.map((photographer, index) => (
                    <div key={photographer._id || index} className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-gray-900">{photographer.name}</p>
                        <p className="text-sm text-gray-500">{photographer.email}</p>
                      </div>
                      <span className="badge badge-blue">
                        {t('{count} заказов', { count: photographer.orderCount })}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray-500">{t('Нет данных для отображения')}</p>
              )}
            </div>

            <div className="card">
              <h2 className="text-lg font-semibold mb-4">{t('Последние заказы')}</h2>
              {summary.recentOrders?.length ? (
                <div className="space-y-3">
                  {summary.recentOrders.map((order) => {
                    const status = normalizeStatus(order.status)
                    return (
                      <div key={order._id} className="flex items-center justify-between">
                        <div>
                          <p className="font-medium text-gray-900">
                            {order.serviceName || order.service?.name || t('Заказ')}
                          </p>
                          <p className="text-sm text-gray-500">
                            {order.client?.name || t('Клиент')}
                          </p>
                        </div>
                        <span className={`badge ${statusColors[status] || 'badge-gray'}`}>
                          {statusLabelMap[status] || order.status}
                        </span>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <p className="text-sm text-gray-500">{t('Нет данных для отображения')}</p>
              )}
            </div>
          </div>
        </>
      )}

      <div className="card">
        <h2 className="text-lg font-semibold mb-4">{t('Статистика заказов')}</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
          <div>
            <label className="text-xs text-gray-500">{t('Начало дня')}</label>
            <input
              type="date"
              className="input mt-1"
              value={filters.startDate}
              onChange={(event) => setFilters((prev) => ({
                ...prev,
                startDate: event.target.value,
              }))}
            />
          </div>
          <div>
            <label className="text-xs text-gray-500">{t('Конец дня')}</label>
            <input
              type="date"
              className="input mt-1"
              value={filters.endDate}
              onChange={(event) => setFilters((prev) => ({
                ...prev,
                endDate: event.target.value,
              }))}
            />
          </div>
          <div>
            <label className="text-xs text-gray-500">{t('Статус')}</label>
            <select
              className="input mt-1"
              value={filters.status}
              onChange={(event) => setFilters((prev) => ({
                ...prev,
                status: event.target.value,
              }))}
            >
              {statusOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {t(option.label)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <button
              className="btn btn-primary w-full"
              onClick={loadStatistics}
              disabled={statsLoading}
            >
              {statsLoading ? t('Загрузка данных...') : t('Обновить')}
            </button>
          </div>
        </div>

        {statistics ? (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
              <div className="rounded-lg border border-gray-100 p-4">
                <p className="text-sm text-gray-500">{t('Всего заказов')}</p>
                <p className="text-2xl font-semibold">{statistics.totalOrders}</p>
              </div>
              <div className="rounded-lg border border-gray-100 p-4">
                <p className="text-sm text-gray-500">{t('Общий доход')}</p>
                <p className="text-2xl font-semibold">
                  {currencyFormat.format(statistics.totalRevenue)}
                </p>
              </div>
              <div className="rounded-lg border border-gray-100 p-4">
                <p className="text-sm text-gray-500">{t('Средний чек')}</p>
                <p className="text-2xl font-semibold">
                  {currencyFormat.format(statistics.avgPrice)}
                </p>
              </div>
            </div>
            {statistics.orders?.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-gray-500">
                      <th className="py-2">{t('Дата')}</th>
                      <th className="py-2">{t('Клиент')}</th>
                      <th className="py-2">{t('Услуга')}</th>
                      <th className="py-2">{t('Статус')}</th>
                      <th className="py-2">{t('Стоимость')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {statistics.orders.slice(0, 8).map((order) => {
                      const status = normalizeStatus(order.status)
                      return (
                        <tr key={order._id} className="border-t border-gray-100">
                          <td className="py-2 text-gray-600">
                            {order.date || order.createdAt?.slice(0, 10)}
                          </td>
                          <td className="py-2 text-gray-600">{order.client?.name || '-'}</td>
                          <td className="py-2 text-gray-600">
                            {order.serviceName || order.service?.name || '-'}
                          </td>
                          <td className="py-2">
                            <span className={`badge ${statusColors[status] || 'badge-gray'}`}>
                              {statusLabelMap[status] || order.status}
                            </span>
                          </td>
                          <td className="py-2 text-gray-600">
                            {currencyFormat.format(order.price ?? 0)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-gray-500">{t('Нет данных для отображения')}</p>
            )}
          </>
        ) : (
          <p className="text-sm text-gray-500">{t('Выбрать период')}</p>
        )}
      </div>
    </div>
  )
}
