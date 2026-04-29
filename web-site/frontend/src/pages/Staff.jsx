import { useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { Plus, X, Trash2 } from 'lucide-react'
import { usersAPI } from '../services/api'
import { useLanguage } from '../context/LanguageContext'

export default function Staff() {
  const { t } = useLanguage()
  const [staff, setStaff] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    role: 'manager',
  })

  useEffect(() => {
    loadStaff()
  }, [])

  const loadStaff = async () => {
    try {
      const { data } = await usersAPI.getAll()
      setStaff(data)
    } catch (error) {
      toast.error(t('Ошибка загрузки сотрудников'))
    } finally {
      setLoading(false)
    }
  }

  const grouped = useMemo(() => {
    return {
      managers: staff.filter((item) => item.role === 'manager'),
      photographers: staff.filter((item) => item.role === 'photographer'),
    }
  }, [staff])

  const closeModal = () => {
    setShowModal(false)
    setFormData({
      name: '',
      email: '',
      password: '',
      phone: '',
      role: 'manager',
    })
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    try {
      await usersAPI.create(formData)
      toast.success(t('Сотрудник создан'))
      closeModal()
      loadStaff()
    } catch (error) {
      toast.error(error.response?.data?.message || t('Ошибка создания'))
    }
  }

  const handleDelete = async (id) => {
    if (!window.confirm(t('Вы уверены, что хотите удалить этого сотрудника?'))) return
    try {
      await usersAPI.delete(id)
      toast.success(t('Сотрудник удален'))
      loadStaff()
    } catch (error) {
      toast.error(t('Ошибка при удалении'))
    }
  }

  if (loading) {
    return <div className="text-center py-8">{t('Загрузка...')}</div>
  }

  const roleLabels = {
    manager: t('Менеджер'),
    photographer: t('Фотограф'),
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold text-gray-900">{t('Сотрудники')}</h1>
        <button
          onClick={() => setShowModal(true)}
          className="btn btn-primary flex items-center gap-2"
        >
          <Plus className="w-5 h-5" />
          {t('Добавить сотрудника')}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6">
        {[{ title: t('Менеджеры'), items: grouped.managers }, { title: t('Фотографы'), items: grouped.photographers }].map((group) => (
          <div key={group.title} className="card">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">{group.title}</h2>
            <div className="space-y-3">
              {group.items.map((member) => (
                <div key={member._id} className="flex items-center justify-between rounded-xl border border-gray-100 px-4 py-3">
                  <div>
                    <p className="text-sm font-semibold text-gray-900">{member.name}</p>
                    <p className="text-xs text-gray-500">{member.email}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-xs uppercase tracking-[0.28em] text-gray-500">
                      {roleLabels[member.role] || member.role}
                    </span>
                    <button 
                      onClick={() => handleDelete(member._id)}
                      className="p-2 text-red-500 hover:bg-red-50 rounded-full transition-colors"
                      title={t('Удалить')}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
              {group.items.length === 0 && (
                <p className="text-sm text-gray-500">{t('Пока нет сотрудников.')}</p>
              )}
            </div>
          </div>
        ))}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white rounded-2xl p-8 max-w-md w-full">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-gray-900">{t('Новый сотрудник')}</h2>
              <button onClick={closeModal} className="text-gray-400 hover:text-gray-600">
                <X className="w-6 h-6" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('Имя')}</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(event) => setFormData({ ...formData, name: event.target.value })}
                  className="input"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Email</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(event) => setFormData({ ...formData, email: event.target.value })}
                  className="input"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('Пароль')}</label>
                <input
                  type="password"
                  value={formData.password}
                  onChange={(event) => setFormData({ ...formData, password: event.target.value })}
                  className="input"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('Телефон')}</label>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(event) => setFormData({ ...formData, phone: event.target.value })}
                  className="input"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('Роль')}</label>
                <select
                  value={formData.role}
                  onChange={(event) => setFormData({ ...formData, role: event.target.value })}
                  className="input"
                >
                  <option value="manager">{t('Менеджер')}</option>
                  <option value="photographer">{t('Фотограф')}</option>
                </select>
              </div>

              <div className="flex gap-3 pt-4">
                <button type="button" onClick={closeModal} className="btn btn-secondary flex-1">
                  {t('Отмена')}
                </button>
                <button type="submit" className="btn btn-primary flex-1">
                  {t('Создать')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
