import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Trash2 } from 'lucide-react'
import { API_PUBLIC_URL, galleryAPI, studiosAPI } from '../services/api'
import { useLanguage } from '../context/LanguageContext'

const emptyForm = {
  name: '',
  city: '',
  address: '',
  description: '',
  phone: '',
  email: '',
  workdayStart: '09:00',
  workdayEnd: '20:00',
  slotStepMinutes: 30,
}

const allowedTypes = ['image/jpeg', 'image/png']

const resolvePhotoUrl = (url) => {
  if (!url) return ''
  if (url.startsWith('http')) return url
  return `${API_PUBLIC_URL}${url}`
}

export default function StudioProfile() {
  const { t } = useLanguage()
  const [studio, setStudio] = useState(null)
  const [formData, setFormData] = useState(emptyForm)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [galleryPhotos, setGalleryPhotos] = useState([])
  const [galleryLoading, setGalleryLoading] = useState(true)
  const [selectedFile, setSelectedFile] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [fileInputKey, setFileInputKey] = useState(0)
  
  const [locationFile, setLocationFile] = useState(null)
  const [uploadingLocation, setUploadingLocation] = useState(false)
  const [locationInputKey, setLocationInputKey] = useState(100)

  useEffect(() => {
    loadStudio()
    loadGallery()
  }, [])

  const loadStudio = async () => {
    try {
      const { data } = await studiosAPI.getMine()
      setStudio(data)
      setFormData({
        name: data.name || '',
        city: data.city || '',
        address: data.address || '',
        description: data.description || '',
        phone: data.phone || '',
        email: data.email || '',
        workdayStart: data.workdayStart || '09:00',
        workdayEnd: data.workdayEnd || '20:00',
        slotStepMinutes: data.slotStepMinutes || 30,
      })
    } catch (error) {
      if (error.response?.status !== 404) {
        toast.error(t('Ошибка загрузки студии'))
      }
    } finally {
      setLoading(false)
    }
  }

  const loadGallery = async () => {
    setGalleryLoading(true)
    try {
      const { data } = await galleryAPI.getMine()
      setGalleryPhotos(data)
    } catch (error) {
      if (error.response?.status !== 400) {
        toast.error(error.response?.data?.message || t('Ошибка загрузки галереи'))
      }
    } finally {
      setGalleryLoading(false)
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSaving(true)
    try {
      if (studio) {
        const { data } = await studiosAPI.update(studio._id, formData)
        setStudio(data)
        toast.success(t('Студия обновлена'))
      } else {
        const { data } = await studiosAPI.create(formData)
        setStudio(data)
        toast.success(t('Студия создана'))
      }
    } catch (error) {
      toast.error(error.response?.data?.message || t('Ошибка сохранения'))
    } finally {
      setSaving(false)
    }
  }

  const handleFileChange = (event) => {
    const file = event.target.files?.[0]
    setSelectedFile(file || null)
  }

  const handleUpload = async (event) => {
    event.preventDefault()
    if (!selectedFile) {
      toast.error(t('Выберите файл'))
      return
    }
    if (!allowedTypes.includes(selectedFile.type)) {
      toast.error(t('Разрешены только JPG и PNG'))
      return
    }

    setUploading(true)
    try {
      await galleryAPI.upload(selectedFile)
      toast.success(t('Фото добавлено в галерею'))
      setSelectedFile(null)
      setFileInputKey((prev) => prev + 1)
      loadGallery()
    } catch (error) {
      toast.error(error.response?.data?.message || t('Ошибка загрузки'))
    } finally {
      setUploading(false)
    }
  }

  const handleDeletePhoto = async (photoId) => {
    if (!window.confirm(t('Удалить это фото?'))) return
    try {
      await galleryAPI.delete(photoId)
      toast.success(t('Фото удалено'))
      loadGallery()
    } catch (error) {
      toast.error(t('Ошибка удаления'))
    }
  }

  const handleLocationFileChange = (event) => {
    const file = event.target.files?.[0]
    setLocationFile(file || null)
  }

  const handleUploadLocation = async (event) => {
    event.preventDefault()
    if (!locationFile) {
      toast.error(t('Выберите файл'))
      return
    }
    const isVideo = locationFile.type.startsWith('video/')
    const isImage = allowedTypes.includes(locationFile.type)
    
    if (!isVideo && !isImage) {
      toast.error(t('Разрешены только JPG, PNG и видео'))
      return
    }

    setUploadingLocation(true)
    try {
      const { data } = await studiosAPI.uploadLocation(studio._id, locationFile)
      setStudio(prev => ({
        ...prev,
        locations: [...(prev.locations || []), data.location]
      }))
      toast.success(t('Локация добавлена'))
      setLocationFile(null)
      setLocationInputKey((prev) => prev + 1)
    } catch (error) {
      toast.error(error.response?.data?.message || t('Ошибка загрузки'))
    } finally {
      setUploadingLocation(false)
    }
  }

  const handleDeleteLocation = async (locationId) => {
    if (!window.confirm(t('Удалить эту локацию?'))) return
    try {
      await studiosAPI.deleteLocation(studio._id, locationId)
      setStudio(prev => ({
        ...prev,
        locations: (prev.locations || []).filter(l => l.id !== locationId)
      }))
      toast.success(t('Локация удалена'))
    } catch (error) {
      toast.error(t('Ошибка удаления'))
    }
  }

  if (loading) {
    return <div className="text-center py-8">{t('Загрузка...')}</div>
  }

  return (
    <div>
      <h1 className="text-3xl font-bold text-gray-900 mb-6">{t('Профиль студии')}</h1>
      <div className="card">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">{t('Название')}</label>
              <input
                type="text"
                value={formData.name}
                onChange={(event) => setFormData({ ...formData, name: event.target.value })}
                className="input"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">{t('Город')}</label>
              <input
                type="text"
                value={formData.city}
                onChange={(event) => setFormData({ ...formData, city: event.target.value })}
                className="input"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">{t('Адрес')}</label>
              <input
                type="text"
                value={formData.address}
                onChange={(event) => setFormData({ ...formData, address: event.target.value })}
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
              <label className="block text-sm font-medium text-gray-700 mb-2">Email</label>
              <input
                type="email"
                value={formData.email}
                onChange={(event) => setFormData({ ...formData, email: event.target.value })}
                className="input"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">{t('Шаг слотов (мин)')}</label>
              <input
                type="number"
                min="5"
                value={formData.slotStepMinutes}
                onChange={(event) => setFormData({ ...formData, slotStepMinutes: Number(event.target.value) })}
                className="input"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">{t('Начало дня')}</label>
              <input
                type="time"
                value={formData.workdayStart}
                onChange={(event) => setFormData({ ...formData, workdayStart: event.target.value })}
                className="input"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">{t('Конец дня')}</label>
              <input
                type="time"
                value={formData.workdayEnd}
                onChange={(event) => setFormData({ ...formData, workdayEnd: event.target.value })}
                className="input"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">{t('Описание')}</label>
            <textarea
              value={formData.description}
              onChange={(event) => setFormData({ ...formData, description: event.target.value })}
              className="input"
              rows="4"
            />
          </div>

          <button type="submit" disabled={saving} className="btn btn-primary">
            {saving ? t('Сохранение...') : t('Сохранить')}
          </button>
        </form>
      </div>

      <div className="card mt-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">{t('Галерея студии')}</h2>
            <p className="text-sm text-gray-500">{t('Загружайте фото по одному файлу (JPG или PNG).')}</p>
          </div>
          <span className="text-xs text-gray-400">{t('{count} фото', { count: galleryPhotos.length })}</span>
        </div>

        <form onSubmit={handleUpload} className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <input
            key={fileInputKey}
            type="file"
            accept="image/jpeg,image/png"
            onChange={handleFileChange}
            className="input"
          />
          <button type="submit" disabled={uploading} className="btn btn-primary sm:w-auto">
            {uploading ? t('Загрузка...') : t('Загрузить')}
          </button>
        </form>

        <div className="mt-6">
          {galleryLoading ? (
            <p className="text-sm text-gray-500">{t('Загрузка галереи...')}</p>
          ) : galleryPhotos.length ? (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
              {galleryPhotos.map((photo) => (
                <div key={photo._id} className="relative overflow-hidden rounded-xl border border-gray-200 bg-gray-50 group">
                  <img
                    src={resolvePhotoUrl(photo.url)}
                    alt={photo.originalName || t('Фото')}
                    className="h-36 w-full object-cover transition-transform group-hover:scale-105"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <button
                      type="button"
                      onClick={() => handleDeletePhoto(photo._id)}
                      className="p-2 bg-red-500 hover:bg-red-600 text-white rounded-full transition-colors"
                      title={t('Удалить')}
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-500">{t('Пока нет загруженных фотографий.')}</p>
          )}
        </div>
      </div>

      <div className="card mt-8 border-l-4 border-l-[var(--site-accent)] relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-[var(--site-accent)] opacity-5 rounded-full blur-3xl pointer-events-none" />
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6 relative z-10">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">{t('Интерьеры и локации студии')}</h2>
            <p className="text-sm text-gray-500">{t('Загружайте фото и видео ваших залов. Клиенты увидят их при бронировании.')}</p>
          </div>
          <span className="text-xs text-gray-400">{t('{count} файлов', { count: (studio?.locations || []).length })}</span>
        </div>

        <form onSubmit={handleUploadLocation} className="flex flex-col gap-4 sm:flex-row sm:items-center relative z-10">
          <input
            key={locationInputKey}
            type="file"
            accept="image/jpeg,image/png,video/mp4,video/quicktime"
            onChange={handleLocationFileChange}
            className="input"
          />
          <button type="submit" disabled={uploadingLocation || !studio} className="btn btn-primary bg-[var(--site-accent)] hover:bg-[#b08b40] sm:w-auto">
            {uploadingLocation ? t('Загрузка...') : t('Загрузить локацию')}
          </button>
        </form>

        <div className="mt-6 relative z-10">
          {(studio?.locations || []).length ? (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
              {studio.locations.map((loc) => (
                <div key={loc.id} className="relative overflow-hidden rounded-xl border border-gray-200 bg-gray-50 group aspect-[4/3]">
                  {loc.type === 'video' ? (
                    <video
                      src={resolvePhotoUrl(loc.url)}
                      className="w-full h-full object-cover transition-transform group-hover:scale-105"
                      autoPlay
                      muted
                      loop
                      playsInline
                    />
                  ) : (
                    <img
                      src={resolvePhotoUrl(loc.url)}
                      className="w-full h-full object-cover transition-transform group-hover:scale-105"
                      loading="lazy"
                    />
                  )}
                  
                  {loc.type === 'video' && (
                    <div className="absolute top-2 left-2 px-2 py-0.5 bg-black/60 text-white text-[10px] uppercase tracking-wider rounded backdrop-blur-sm">
                      Видео
                    </div>
                  )}

                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <button
                      type="button"
                      onClick={() => handleDeleteLocation(loc.id)}
                      className="p-2 bg-red-500 hover:bg-red-600 text-white rounded-full transition-colors shadow-lg"
                      title={t('Удалить')}
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-10 bg-gray-50 rounded-xl border border-dashed border-gray-300">
              <p className="text-sm text-gray-500">{t('У вашей студии еще нет загруженных локаций.')}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
