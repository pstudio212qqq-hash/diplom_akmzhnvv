import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Plus, X, Trash2, Edit2, Eye, EyeOff } from 'lucide-react'
import { usersAPI, studiosAPI } from '../services/api'
import { useLanguage } from '../context/LanguageContext'

export default function Directors() {
  const { t } = useLanguage()
  const [directors, setDirectors] = useState([])
  const [studios, setStudios] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [selectedDirectorId, setSelectedDirectorId] = useState(null)
  const [showPassword, setShowPassword] = useState(false)
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    role: 'director',
  })

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    setLoading(true)
    try {
      const [usersRes, studiosRes] = await Promise.all([
        usersAPI.getAll({ role: 'director' }),
        studiosAPI.getAll()
      ])
      setDirectors(usersRes.data)
      setStudios(studiosRes.data)
    } catch (error) {
      toast.error(t('Ошибка загрузки данных'))
    } finally {
      setLoading(false)
    }
  }

  const getStudioName = (ownerId) => {
    const studio = studios.find(s => s.ownerId === ownerId)
    return studio ? studio.name : t('Студия не создана')
  }

  const closeModal = () => {
    setShowModal(false)
    setIsEditing(false)
    setSelectedDirectorId(null)
    setShowPassword(false)
    setFormData({
      name: '',
      email: '',
      password: '',
      phone: '',
      role: 'director',
    })
  }

  const handleEdit = (director) => {
    setIsEditing(true)
    setSelectedDirectorId(director._id)
    setFormData({
      name: director.name || '',
      email: director.email || '',
      password: '', // Empty for security, only if user wants to change it
      phone: director.phone || '',
      role: 'director',
    })
    setShowModal(true)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    try {
      if (isEditing) {
        const updateData = { ...formData }
        if (!updateData.password) delete updateData.password // Don't update password if empty
        await usersAPI.update(selectedDirectorId, updateData)
        toast.success(t('Данные обновлены'))
      } else {
        await usersAPI.create(formData)
        toast.success(t('Директор создан'))
      }
      closeModal()
      loadData()
    } catch (error) {
      toast.error(error.response?.data?.message || t('Ошибка сохранения'))
    }
  }

  const handleDelete = async (id) => {
    if (!window.confirm(t('Вы уверены, что хотите удалить этого директора?'))) return
    try {
      await usersAPI.delete(id)
      toast.success(t('Директор удален'))
      loadData()
    } catch (error) {
      toast.error(t('Ошибка при удалении'))
    }
  }

  if (loading) {
    return <div className="text-center py-8">{t('Загрузка...')}</div>
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold text-gray-900">{t('Директора')}</h1>
        <button
          onClick={() => setShowModal(true)}
          className="btn btn-primary flex items-center gap-2"
        >
          <Plus className="w-5 h-5" />
          {t('Создать директора')}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6">
        {directors.map((director) => (
          <div key={director._id} className="card group hover:border-[var(--site-accent)] transition-all">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-lg font-semibold text-[var(--site-ink)] truncate">{director.name}</p>
                <p className="text-sm text-[var(--site-accent)] font-medium mt-1">
                  {t('Студия:')} {getStudioName(director._id)}
                </p>
                <p className="text-sm text-[var(--site-muted)] mt-1">{director.email}</p>
                <p className="text-sm text-[var(--site-muted)] mt-1">{t('Телефон:')} {director.phone || '—'}</p>
              </div>
              <div className="flex items-center gap-3 flex-shrink-0">
                <span className="px-3 py-1 text-xs uppercase tracking-widest border border-[var(--site-border)] text-[var(--site-accent)] rounded-lg">{t('Директор')}</span>
                <button 
                  onClick={() => handleEdit(director)}
                  className="p-2 text-gray-400 hover:text-[var(--site-accent)] hover:bg-[var(--site-accent)]/10 rounded-full transition-colors"
                  title={t('Редактировать')}
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button 
                  onClick={() => handleDelete(director._id)}
                  className="p-2 text-red-500 hover:bg-red-500/10 rounded-full transition-colors"
                  title={t('Удалить')}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {directors.length === 0 && (
        <div className="text-center py-12 text-gray-500">{t('Директоров пока нет')}</div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white rounded-2xl p-8 max-w-md w-full shadow-2xl site-fade-up">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-gray-900">
                {isEditing ? t('Редактировать директора') : t('Новый директор')}
              </h2>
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
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Пароль')} {isEditing && <span className="text-xs text-gray-400 font-normal">({t('оставьте пустым, чтобы не менять')})</span>}
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={formData.password}
                    onChange={(event) => setFormData({ ...formData, password: event.target.value })}
                    className="input pr-11"
                    required={!isEditing}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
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
              <div className="flex gap-3 pt-4">
                <button type="button" onClick={closeModal} className="btn btn-secondary flex-1">
                  {t('Отмена')}
                </button>
                <button type="submit" className="btn btn-primary flex-1">
                  {isEditing ? t('Сохранить') : t('Создать')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
