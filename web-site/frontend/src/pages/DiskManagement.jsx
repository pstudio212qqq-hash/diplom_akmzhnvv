import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { ordersAPI, disksAPI, chatAPI, API_PUBLIC_URL } from '../services/api'
import toast from 'react-hot-toast'
import { 
  Upload, 
  Image as ImageIcon, 
  Settings, 
  Layout as LayoutIcon, 
  Share2, 
  Eye, 
  Trash2, 
  ChevronLeft,
  Copy,
  Mail,
  CheckCircle,
  Plus,
  MessageSquare // <-- Иконка для чата
} from 'lucide-react'
import { useLanguage } from '../context/LanguageContext'
import Chat from '../components/Chat' // <-- Подключаем наш компонент чата

const resolveUrl = (url) => {
  if (!url) return ''
  if (url.startsWith('http')) return url
  return `${API_PUBLIC_URL}${url}`
}

export default function DiskManagement() {
  const { orderId } = useParams()
  const navigate = useNavigate()
  const { t } = useLanguage()
  const [order, setOrder] = useState(null)
  const [disk, setDisk] = useState(null)
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [showShareModal, setShowShareModal] = useState(false)
  const [shareMethod, setShareMethod] = useState('email')
  const [shareContact, setShareContact] = useState('')
  const [activeTab, setActiveTab] = useState('project') // project, chat, settings, design
  const coverInputRef = useRef()
  const photosInputRef = useRef()

  useEffect(() => {
    loadData()
  }, [orderId])

  const loadData = async () => {
    try {
      const [orderRes, diskRes] = await Promise.all([
        ordersAPI.getById(orderId),
        disksAPI.getByOrder(orderId)
      ])
      setOrder(orderRes.data)
      setDisk(diskRes.data)
    } catch (error) {
      toast.error(t('Ошибка загрузки данных'))
      navigate('/admin/orders')
    } finally {
      setLoading(false)
    }
  }

  const [unreadCount, setUnreadCount] = useState(0)

  useEffect(() => {
    const loadUnread = async () => {
      try {
        const { data } = await chatAPI.getUnreadCounts()
        setUnreadCount(data[orderId] || 0)
      } catch (err) {}
    }
    loadUnread()
    const interval = setInterval(loadUnread, 10000)
    return () => clearInterval(interval)
  }, [orderId])

  const handleUpdateDisk = async (updates) => {
    try {
      const { data } = await disksAPI.update(orderId, updates)
      setDisk(data)
      toast.success(t('Сохранено'))
    } catch (error) {
      toast.error(t('Ошибка сохранения'))
    }
  }

  const handleUpload = async (event, isCover = false) => {
    const files = event.target.files
    if (!files || files.length === 0) return

    setUploading(true)
    try {
      if (isCover) {
        await disksAPI.upload(orderId, files[0], true)
      } else {
        for (let i = 0; i < files.length; i++) {
          await disksAPI.upload(orderId, files[i], false)
        }
      }
      await loadData()
      toast.success(t('Загрузка завершена'))
    } catch (error) {
      toast.error(t('Ошибка при загрузке'))
    } finally {
      setUploading(false)
      if (coverInputRef.current) coverInputRef.current.value = ''
      if (photosInputRef.current) photosInputRef.current.value = ''
    }
  }

  const handleRemovePhoto = async (photoId) => {
    const newPhotos = disk.photos.filter(p => p.id !== photoId)
    await handleUpdateDisk({ photos: newPhotos })
  }

  const copyShareLink = () => {
    const link = `${window.location.origin}/disk/${disk.slug}`
    navigator.clipboard.writeText(link)
    toast.success(t('Ссылка скопирована'))
  }

  const shareWithClient = () => {
    setShareContact(order?.client?.email || '')
    setShowShareModal(true)
  }

  const handleShareSubmit = async (e) => {
    e.preventDefault()
    try {
      await disksAPI.share(orderId)
      toast.success(t('Ссылка успешно отправлена'))
      setShowShareModal(false)
    } catch (error) {
      toast.error(t('Ошибка при отправке ссылки'))
    }
  }

  if (loading) return <div className="flex items-center justify-center min-h-screen">{t('Загрузка...')}</div>

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-6 mb-8">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate('/admin/orders')} className="p-2 hover:bg-white/5 rounded-full transition-colors">
            <ChevronLeft className="w-6 h-6" />
          </button>
          <div>
            <div className="text-xs uppercase tracking-[0.3em] text-[var(--site-muted)] mb-1">
              {t('Все проекты')}
            </div>
            <h1 className="text-3xl font-bold text-[var(--site-ink)]">{disk?.title || order?.serviceName}</h1>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button 
            onClick={copyShareLink}
            className="flex items-center gap-2 px-4 py-2 hover:bg-white/5 rounded-full text-sm font-medium transition-colors"
          >
            <Share2 className="w-4 h-4" />
            {t('Поделиться проектом')}
          </button>
          <Link 
            to={`/disk/${disk?.slug}`} 
            target="_blank"
            className="btn btn-secondary px-6"
          >
            {t('Предпросмотр')}
          </Link>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-8 border-b border-white/10 mb-8 overflow-x-auto site-scrollbar">
        {[
          { id: 'project', label: t('Проект'), icon: ImageIcon },
          { 
            id: 'chat', 
            label: (
              <div className="flex items-center gap-2">
                {t('Чат')}
                {unreadCount > 0 && (
                  <span className="w-5 h-5 bg-red-500 text-white text-[10px] flex items-center justify-center rounded-full animate-pulse">
                    {unreadCount}
                  </span>
                )}
              </div>
            ), 
            icon: MessageSquare 
          },
          { id: 'favorites', label: t(`Избранное (${disk?.photos?.filter(p => p.isFavorite).length || 0})`), icon: () => <span className="text-lg text-[var(--site-accent)]">♥</span> },
          { id: 'settings', label: t('Настройки'), icon: Settings },
          { id: 'design', label: t('Дизайн и обложка'), icon: LayoutIcon },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 pb-4 text-sm font-medium transition-all relative ${
              activeTab === tab.id ? 'text-[var(--site-accent)]' : 'text-[var(--site-muted)]'
            }`}
          >
            {typeof tab.icon === 'function' ? tab.icon() : <tab.icon className="w-4 h-4" />}
            {tab.label}
            {activeTab === tab.id && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[var(--site-accent)] shadow-[0_0_8px_var(--site-accent)]" />
            )}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Content Area */}
        <div className="lg:col-span-2 space-y-8">
          
          {/* Вкладка Проекта */}
          {activeTab === 'project' && (
            <div className="space-y-6">
              <div 
                className="card border-dashed border-2 flex flex-col items-center justify-center py-12 text-center cursor-pointer hover:border-[var(--site-accent)] transition-all group"
                onClick={() => photosInputRef.current?.click()}
              >
                <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-4 group-hover:bg-[var(--site-accent)] group-hover:text-black transition-all">
                  <Plus className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-bold mb-2">{t('Загрузить фотографии')}</h3>
                <p className="text-[var(--site-muted)] text-sm max-w-xs">{t('Выберите файлы или перетащите их сюда (JPG, PNG)')}</p>
                <input 
                  type="file" 
                  ref={photosInputRef} 
                  multiple 
                  className="hidden" 
                  onChange={(e) => handleUpload(e, false)}
                  accept="image/*"
                />
              </div>

              {uploading && (
                <div className="flex items-center gap-3 text-sm text-[var(--site-accent)] anim-fade-in">
                  <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  {t('Идет загрузка файлов...')}
                </div>
              )}

              {/* Photos Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {disk?.photos?.map((photo) => (
                  <div key={photo.id} className="relative aspect-[3/4] group rounded-xl overflow-hidden border border-white/10">
                    <img src={resolveUrl(photo.url)} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                      <button 
                        onClick={() => handleRemovePhoto(photo.id)}
                        className="p-2 bg-red-500/80 rounded-full hover:bg-red-500 transition-colors"
                      >
                        <Trash2 className="w-4 h-4 text-white" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Вкладка Чата */}
          {activeTab === 'chat' && (
            <div className="space-y-6 anim-fade-in">
              <div>
                <h2 className="text-2xl font-bold mb-2">{t('Чат с клиентом')}</h2>
                <p className="text-[var(--site-muted)] mb-4">
                  {t('Обсуждайте детали съемки, правки и сроки в реальном времени.')}
                </p>
              </div>
              <Chat orderId={orderId} />
            </div>
          )}

          {/* Вкладка Избранного */}
          {activeTab === 'favorites' && (
            <div className="space-y-6 anim-fade-in">
              <div>
                <h2 className="text-2xl font-bold mb-2">{t('Избранные фото')}</h2>
                <p className="text-[var(--site-muted)] mb-4">
                  {t('Здесь отображаются фотографии, которые клиент отметил сердечком.')}
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {disk?.photos?.filter(p => p.isFavorite).map((photo) => (
                  <div key={photo.id} className="relative aspect-[3/4] group rounded-xl overflow-hidden border border-[var(--site-accent)] shadow-[0_0_10px_rgba(200,165,92,0.2)]">
                    <img src={resolveUrl(photo.url)} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />
                    <div className="absolute top-2 right-2 p-1 bg-black/50 backdrop-blur-sm rounded-full">
                      <span className="text-red-500 text-xs">❤️</span>
                    </div>
                  </div>
                ))}
                {!disk?.photos?.some(p => p.isFavorite) && (
                  <div className="col-span-full py-12 text-center text-[var(--site-muted)] bg-white/5 rounded-2xl border border-white/10">
                    {t('Клиент пока ничего не добавил в избранное.')}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Вкладка Дизайна */}
          {activeTab === 'design' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Левая часть: настройки */}
              <div className="space-y-8">
                {/* Обложка */}
                <div>
                  <h3 className="text-sm uppercase tracking-widest text-[var(--site-muted)] mb-4">{t('Обложка проекта')}</h3>
                  <div
                    className="relative aspect-video rounded-xl overflow-hidden border border-white/10 bg-white/5 cursor-pointer group"
                    onClick={() => coverInputRef.current?.click()}
                  >
                    {disk?.coverUrl ? (
                      <img src={resolveUrl(disk.coverUrl)} className="w-full h-full object-cover group-hover:opacity-80 transition-opacity" />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-white/30">
                        <ImageIcon className="w-10 h-10" />
                        <span className="text-xs">{t('Нажмите чтобы загрузить')}</span>
                      </div>
                    )}
                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 bg-black/50 transition-all">
                      <span className="text-white text-sm font-medium">{t('Изменить обложку')}</span>
                    </div>
                  </div>
                  <input type="file" ref={coverInputRef} className="hidden" onChange={(e) => handleUpload(e, true)} accept="image/*" />
                </div>

                {/* Шрифт */}
                <div>
                  <h3 className="text-sm uppercase tracking-widest text-[var(--site-muted)] mb-4">{t('Шрифт')}</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {[
                      { id: 'elegant', label: t('Элегантный'), fontFamily: 'Georgia, serif', sample: 'Elegante', sub: 'refinement' },
                      { id: 'universal', label: t('Универсальный'), fontFamily: 'Inter, sans-serif', sample: 'Universal', sub: 'neutral' },
                      { id: 'modern', label: t('Модерн'), fontFamily: 'Arial, sans-serif', sample: 'MODERN', sub: 'minimalistic' },
                      { id: 'classic', label: t('Классический'), fontFamily: '"Times New Roman", serif', sample: 'Classic', sub: 'tradition' },
                      { id: 'decorate', label: t('Декоративный'), fontFamily: 'cursive', sample: 'Decorate', sub: 'expressive' },
                      { id: 'light', label: t('Лёгкий'), fontFamily: '"Helvetica Neue", sans-serif', sample: 'LIGHT', sub: 'friendly' },
                    ].map(font => {
                      const selected = (disk?.settings?.fontStyle || 'universal') === font.id
                      return (
                        <button
                          key={font.id}
                          onClick={() => handleUpdateDisk({ settings: { ...disk?.settings, fontStyle: font.id } })}
                          className={`relative rounded-xl border-2 p-3 transition-all text-center ${
                            selected ? 'border-[var(--site-accent)] bg-[var(--site-accent)]/5' : 'border-white/10 hover:border-white/30'
                          }`}
                        >
                          <div className="h-14 flex flex-col items-center justify-center">
                            <span className="text-base text-[var(--site-ink)]" style={{ fontFamily: font.fontFamily }}>{font.sample}</span>
                            <span className="text-[10px] text-[var(--site-muted)] mt-0.5" style={{ fontFamily: font.fontFamily }}>{font.sub}</span>
                          </div>
                          {selected && (
                            <div className="absolute bottom-1.5 right-1.5 w-4 h-4 rounded-full bg-[var(--site-accent)] flex items-center justify-center">
                              <span className="text-black text-[10px] font-bold">✓</span>
                            </div>
                          )}
                          <p className="text-[10px] text-[var(--site-muted)] mt-1">{font.label}</p>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Заголовок на обложке */}
                <div>
                  <h3 className="text-sm uppercase tracking-widest text-[var(--site-muted)] mb-4">{t('Заголовок на обложке')}</h3>
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { id: 'thin', weight: '100' },
                      { id: 'regular', weight: '400' },
                      { id: 'bold', weight: '700' },
                    ].map(style => {
                      const selected = (disk?.settings?.titleWeight || 'regular') === style.id
                      return (
                        <button
                          key={style.id}
                          onClick={() => handleUpdateDisk({ settings: { ...disk?.settings, titleWeight: style.id } })}
                          className={`relative rounded-xl border-2 p-3 transition-all ${
                            selected ? 'border-[var(--site-accent)] bg-[var(--site-accent)]/5' : 'border-white/10 hover:border-white/30'
                          }`}
                        >
                          <div className="h-14 flex items-center justify-center">
                            <span className="text-2xl text-[var(--site-ink)]" style={{ fontWeight: style.weight }}>ABC</span>
                          </div>
                          {selected && (
                            <div className="absolute bottom-1.5 right-1.5 w-4 h-4 rounded-full bg-[var(--site-accent)] flex items-center justify-center">
                              <span className="text-black text-[10px] font-bold">✓</span>
                            </div>
                          )}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>

              {/* Правая часть: живое превью */}
              <div className="flex items-start justify-center pt-6">
                {/* Мокап телефона */}
                <div className="relative">
                  {/* Рамка телефона */}
                  <div className="w-[220px] h-[420px] rounded-[32px] border-4 border-white/20 bg-[#0a0a12] shadow-2xl overflow-hidden relative">
                    {/* Шторка телефона */}
                    <div className="absolute top-0 left-1/2 -translate-x-1/2 w-16 h-5 bg-[#0a0a12] rounded-b-xl z-10 border-b border-x border-white/20" />

                    {/* Сам диск */}
                    <div className="w-full h-full flex flex-col overflow-hidden">
                      {/* Обложка */}
                      <div className="relative h-[200px] bg-zinc-900 flex-shrink-0">
                        {disk?.coverUrl ? (
                          <img src={resolveUrl(disk.coverUrl)} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-zinc-800 to-zinc-900">
                            <ImageIcon className="w-8 h-8 text-white/20" />
                          </div>
                        )}
                        {/* Градиент поверх обложки */}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                        <div className="absolute bottom-3 left-3 right-3">
                          <p
                            className="text-white text-sm leading-tight"
                            style={{
                              fontFamily: {
                                elegant: 'Georgia, serif',
                                universal: 'Inter, sans-serif',
                                modern: 'Arial, sans-serif',
                                classic: '"Times New Roman", serif',
                                decorate: 'cursive',
                                light: '"Helvetica Neue", sans-serif',
                              }[disk?.settings?.fontStyle || 'universal'],
                              fontWeight: {
                                thin: 100,
                                regular: 400,
                                bold: 700,
                              }[disk?.settings?.titleWeight || 'regular']
                            }}
                          >
                            {disk?.title || order?.serviceName || 'StudioFlow'}
                          </p>
                          {disk?.description && (
                            <p className="text-white/60 text-[8px] mt-1 line-clamp-2 leading-tight"
                              style={{
                                fontFamily: {
                                  elegant: 'Georgia, serif',
                                  universal: 'Inter, sans-serif',
                                  modern: 'Arial, sans-serif',
                                  classic: '"Times New Roman", serif',
                                  decorate: 'cursive',
                                  light: '"Helvetica Neue", sans-serif',
                                }[disk?.settings?.fontStyle || 'universal']
                              }}
                            >
                              {disk.description}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Фото сетка */}
                      <div className="flex-1 p-2 bg-[#0e0e1a] overflow-hidden">
                        <div className="grid grid-cols-2 gap-1 h-full">
                          {(disk?.photos || []).slice(0, 4).map((photo, i) => (
                            <div key={i} className="rounded-lg overflow-hidden bg-zinc-800">
                              <img src={resolveUrl(photo.url)} className="w-full h-full object-cover" />
                            </div>
                          ))}
                          {(!disk?.photos || disk.photos.length === 0) && [0,1,2,3].map((n) => (
                            <div key={n} className="rounded-lg bg-white/5 animate-pulse" />
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Инфо под мокапом */}
                  <p className="text-center text-xs text-[var(--site-muted)] mt-4">{t('Превью')}</p>
                </div>
              </div>
            </div>
          )}

          {/* Вкладка Настроек */}
          {activeTab === 'settings' && (
             <div className="space-y-8">
               <div className="card space-y-6">
                  <div>
                    <label className="block text-sm font-medium text-[var(--site-muted)] mb-2">{t('Название проекта')}</label>
                    <input 
                      type="text" 
                      className="input" 
                      value={disk?.title || ''} 
                      onChange={(e) => setDisk({...disk, title: e.target.value})}
                      onBlur={() => handleUpdateDisk({ title: disk.title })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[var(--site-muted)] mb-2">{t('Описание / Сообщение для клиента')}</label>
                    <textarea 
                      className="input min-h-[120px] py-4 rounded-[24px]" 
                      value={disk?.description || ''} 
                      onChange={(e) => setDisk({...disk, description: e.target.value})}
                      onBlur={() => handleUpdateDisk({ description: disk.description })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[var(--site-muted)] mb-2">{t('ПИН-код для доступа (опционально)')}</label>
                    <input 
                      type="text" 
                      className="input w-full max-w-xs font-mono tracking-widest text-lg" 
                      placeholder="****"
                      maxLength={10}
                      value={disk?.pinCode || ''} 
                      onChange={(e) => setDisk({...disk, pinCode: e.target.value})}
                      onBlur={() => handleUpdateDisk({ pinCode: disk.pinCode })}
                    />
                    <p className="text-xs text-[var(--site-muted)] mt-2">
                      {t('Если указан, клиент должен будет ввести этот код для просмотра диска.')}
                    </p>
                  </div>
               </div>
             </div>
          )}
        </div>

        {/* Info Sidebar */}
        <div className="space-y-6">
          <div className="card space-y-6">
            <h3 className="text-lg font-bold">{t('Статус проекта')}</h3>
            <div className="flex items-center gap-3 p-3 bg-emerald-500/10 rounded-xl border border-emerald-500/20">
              <CheckCircle className="w-5 h-5 text-emerald-500" />
              <div>
                <div className="text-xs uppercase tracking-wider text-emerald-500 font-bold">{t('Активен')}</div>
                <div className="text-[10px] text-emerald-500/70">{t('Доступно по ссылке')}</div>
              </div>
            </div>

            <div className="space-y-4 pt-4 border-t border-white/10">
              <div className="flex justify-between text-sm">
                <span className="text-[var(--site-muted)]">{t('Объем')}:</span>
                <span className="font-medium">1,2 ГБ / 5 ГБ</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-[var(--site-muted)]">{t('Файлов')}:</span>
                <span className="font-medium">{disk?.photos?.length || 0}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-[var(--site-muted)]">{t('Хранится до')}:</span>
                <span className="font-medium">{(() => { const d = new Date(); d.setMonth(d.getMonth() + 1); return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }); })()}</span>
              </div>
            </div>

            <div className="pt-4 space-y-3">
              <button 
                onClick={shareWithClient}
                className="w-full btn btn-primary flex items-center justify-center gap-2"
              >
                <Mail className="w-4 h-4" />
                {t('Отправить клиенту')}
              </button>
              <button 
                 onClick={copyShareLink}
                 className="w-full btn btn-secondary flex items-center justify-center gap-2"
              >
                <Copy className="w-4 h-4" />
                {t('Копировать ссылку')}
              </button>
            </div>
          </div>

          <div className="card">
             <h3 className="text-sm uppercase tracking-widest text-[var(--site-muted)] mb-4">{t('Информация о заказе')}</h3>
             <div className="space-y-3 text-sm">
                <p><span className="text-[var(--site-muted)]">{t('Клиент')}:</span> {order?.client?.name}</p>
                <p><span className="text-[var(--site-muted)]">{t('Дата')}:</span> {new Date(order?.date).toLocaleDateString()}</p>
                <p><span className="text-[var(--site-muted)]">{t('Услуга')}:</span> {order?.service?.name}</p>
             </div>
          </div>
        </div>
      </div>

      {showShareModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-[#151521] border border-white/10 rounded-2xl p-8 max-w-md w-full">
            <h2 className="text-2xl font-bold text-white mb-6">{t('Отправить проект клиенту')}</h2>
            <form onSubmit={handleShareSubmit} className="space-y-4">
              <div className="flex gap-4 mb-4">
                <button
                  type="button"
                  onClick={() => { setShareMethod('email'); setShareContact(order?.client?.email || '') }}
                  className={`flex-1 py-2 rounded-lg border transition-all ${shareMethod === 'email' ? 'border-[var(--site-accent)] text-[var(--site-accent)] bg-[var(--site-accent)]/10' : 'border-white/10 text-white/50 hover:border-white/30'}`}
                >
                  Email
                </button>
                <button
                  type="button"
                  onClick={() => { setShareMethod('phone'); setShareContact(order?.client?.phone || '') }}
                  className={`flex-1 py-2 rounded-lg border transition-all ${shareMethod === 'phone' ? 'border-[var(--site-accent)] text-[var(--site-accent)] bg-[var(--site-accent)]/10' : 'border-white/10 text-white/50 hover:border-white/30'}`}
                >
                  {t('Номер телефона')}
                </button>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-white/70 mb-2">
                  {shareMethod === 'email' ? 'Email клиента' : 'Номер телефона'}
                </label>
                <input
                  type={shareMethod === 'email' ? 'email' : 'tel'}
                  value={shareContact}
                  onChange={(e) => setShareContact(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:border-[var(--site-accent)] outline-none transition-colors"
                  required
                />
              </div>

              <div className="flex gap-3 pt-4">
                <button type="button" onClick={() => setShowShareModal(false)} className="btn btn-secondary flex-1">
                  {t('Отмена')}
                </button>
                <button type="submit" className="btn btn-primary flex-1">
                  {t('Отправить')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}