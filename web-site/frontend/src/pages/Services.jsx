import { useState, useEffect, useMemo } from 'react'
import { servicesAPI, usersAPI } from '../services/api'
import toast from 'react-hot-toast'
import { Plus, Edit2, Trash2, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useLanguage } from '../context/LanguageContext'

export default function Services() {
  const { user } = useAuth()
  const { t } = useLanguage()
  const [services, setServices] = useState([])
  const [photographers, setPhotographers] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editingService, setEditingService] = useState(null)
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    price: '',
    duration: '',
    photographerIds: [],
    isActive: true,
  })

  useEffect(() => {
    loadServices()
  }, [])

  const photographerMap = useMemo(() => {
    return new Map(photographers.map((photographer) => [photographer._id, photographer.name]))
  }, [photographers])

  const loadServices = async () => {
    try {
      const [servicesRes, photographersRes] = await Promise.all([
        servicesAPI.getAll(),
        usersAPI.getAll({ role: 'photographer' }),
      ])
      setServices(servicesRes.data)
      setPhotographers(photographersRes.data)
    } catch (error) {
      toast.error(t('Ошибка загрузки услуг'))
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    try {
      if (editingService) {
      await servicesAPI.update(editingService._id, formData)
        toast.success(t('Услуга обновлена'))
      } else {
      await servicesAPI.create(formData)
        toast.success(t('Услуга создана'))
      }

      closeModal()
      loadServices()
    } catch (error) {
      toast.error(error.response?.data?.message || t('Ошибка при сохранении'))
    }
  }

  const handleEdit = (service) => {
    setEditingService(service)
    setFormData({
      name: service.name,
      description: service.description,
      price: service.price,
      duration: service.duration,
      photographerIds: service.photographerIds || [],
      isActive: service.isActive,
    })
    setShowModal(true)
  }

  const handleDelete = async (id) => {
    if (!window.confirm(t('Вы уверены, что хотите удалить эту услугу?'))) {
      return
    }

    try {
      await servicesAPI.delete(id)
      toast.success(t('Услуга удалена'))
      loadServices()
    } catch (error) {
      toast.error(t('Ошибка при удалении'))
    }
  }

  const closeModal = () => {
    setShowModal(false)
    setEditingService(null)
    setFormData({
      name: '',
      description: '',
      price: '',
      duration: '',
      photographerIds: [],
      isActive: true,
    })
  }

  const isAdmin = user?.role === 'director'

  const togglePhotographer = (id) => {
    setFormData((prev) => {
      const exists = prev.photographerIds.includes(id)
      return {
        ...prev,
        photographerIds: exists
          ? prev.photographerIds.filter((item) => item !== id)
          : [...prev.photographerIds, id],
      }
    })
  }

  if (loading) {
    return <div className="text-center py-8">{t('Загрузка...')}</div>
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-gray-900">{t('Услуги')}</h1>
        {isAdmin && (
          <button
            onClick={() => setShowModal(true)}
            className="btn btn-primary flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            {t('Добавить услугу')}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {services.map((service) => (
          <div key={service._id} className="card">
            <div className="flex justify-between items-start mb-4">
              <div>
                <h3 className="text-xl font-semibold text-gray-900">{service.name}</h3>
                {!service.isActive && (
                  <span className="inline-block mt-1 px-2 py-1 text-xs bg-gray-200 text-gray-600 rounded">
                    {t('Неактивна')}
                  </span>
                )}
              </div>
              {isAdmin && (
                <div className="flex gap-2">
                  <button
                    onClick={() => handleEdit(service)}
                    className="text-primary-600 hover:text-primary-700"
                  >
                    <Edit2 className="w-5 h-5" />
                  </button>
                  <button
                    onClick={() => handleDelete(service._id)}
                    className="text-red-600 hover:text-red-800"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              )}
            </div>

            <p className="text-gray-600 mb-4">{service.description}</p>
            {service.photographerIds && service.photographerIds.length > 0 && (
              <div className="mb-4 text-xs text-gray-500">
                {t('Фотографы:')} {service.photographerIds.map((id) => photographerMap.get(id)).filter(Boolean).join(', ')}
              </div>
            )}

            <div className="flex justify-between items-center text-sm">
              <span className="text-gray-500">{t('Длительность: {duration} мин', { duration: service.duration })}</span>
              <span className="text-2xl font-bold text-primary-600">{service.price} ₸</span>
            </div>
          </div>
        ))}
      </div>

      {services.length === 0 && (
        <div className="text-center py-12 text-gray-500">
          {t('Услуг пока нет.')}{' '}
          {isAdmin && t('Создайте первую услугу!')}
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-8 max-w-md w-full mx-4">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold text-gray-900">
                {editingService ? t('Редактировать услугу') : t('Новая услуга')}
              </h2>
              <button onClick={closeModal} className="text-gray-400 hover:text-gray-600">
                <X className="w-6 h-6" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Название услуги')}
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="input"
                  required
                  placeholder={t('Например: Фотосъемка портфолио')}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Описание')}
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="input"
                  rows="3"
                  placeholder={t('Описание услуги')}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    {t('Цена (₸)')}
                  </label>
                  <input
                    type="number"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    className="input"
                    required
                    min="0"
                    placeholder="10000"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    {t('Длительность (мин)')}
                  </label>
                  <input
                    type="number"
                    value={formData.duration}
                    onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
                    className="input"
                    required
                    min="0"
                    placeholder="60"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="isActive"
                  checked={formData.isActive}
                  onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                  className="w-4 h-4 text-primary-600 rounded"
                />
                <label htmlFor="isActive" className="text-sm font-medium text-gray-700">
                  {t('Активная услуга')}
                </label>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Назначить фотографов')}
                </label>
                <div className="grid grid-cols-1 gap-2 max-h-40 overflow-y-auto border border-gray-200 rounded-lg p-3">
                  {photographers.map((photographer) => (
                    <label key={photographer._id} className="flex items-center gap-2 text-sm text-gray-700">
                      <input
                        type="checkbox"
                        checked={formData.photographerIds.includes(photographer._id)}
                        onChange={() => togglePhotographer(photographer._id)}
                      />
                      {photographer.name}
                    </label>
                  ))}
                  {photographers.length === 0 && (
                    <p className="text-xs text-gray-500">{t('Нет доступных фотографов')}</p>
                  )}
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <button type="button" onClick={closeModal} className="btn btn-secondary flex-1">
                  {t('Отмена')}
                </button>
                <button type="submit" className="btn btn-primary flex-1">
                  {editingService ? t('Сохранить') : t('Создать')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
