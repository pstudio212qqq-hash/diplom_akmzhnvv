import JSZip from 'jszip'
import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { disksAPI, reviewsAPI, API_PUBLIC_URL } from '../../services/api'
import toast from 'react-hot-toast'
import { 
  Download, 
  Share2, 
  Heart, 
  MessageSquare, 
  ChevronDown,
  X,
  Star
} from 'lucide-react'
import { useLanguage } from '../../context/LanguageContext'

const resolveUrl = (url) => {
  if (!url) return ''
  if (url.startsWith('http')) return url
  return `${API_PUBLIC_URL}${url}`
}

export default function PublicDisk() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const { t } = useLanguage()
  
  const [disk, setDisk] = useState(null)
  const [loading, setLoading] = useState(true)
  const [activePhoto, setActivePhoto] = useState(null)
  const [scrolled, setScrolled] = useState(false)
  const [favorites, setFavorites] = useState(new Set())

  const [requirePin, setRequirePin] = useState(false)
  const [pinInput, setPinInput] = useState('')
  const [pinError, setPinError] = useState('')

  const [showReviewModal, setShowReviewModal] = useState(false)
  const [rating, setRating] = useState(5)
  const [reviewText, setReviewText] = useState('')
  const [reviewType, setReviewType] = useState('studio') // 'studio' or 'photographer'

  useEffect(() => {
    loadDisk()
    const handleScroll = () => setScrolled(window.scrollY > 100)
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [slug])

  const loadDisk = async (pin = null) => {
    setLoading(true)
    setPinError('')
    try {
      const { data } = await disksAPI.view(slug, pin)
      setDisk(data)
      setRequirePin(false)
      if (data?.photos) {
        const favIds = data.photos.filter(p => p.isFavorite).map(p => p.id)
        setFavorites(new Set(favIds))
      }
    } catch (error) {
      if (error.response?.status === 403 || error.response?.data?.message === 'require_pin' || error.response?.data?.detail === 'require_pin') {
        setRequirePin(true)
      } else {
        console.error(error)
      }
      if (pin) setPinError(t('Неверный ПИН-код'))
    } finally {
      setLoading(false)
    }
  }

  const handlePinSubmit = (e) => {
    e.preventDefault()
    if (pinInput.trim()) {
      loadDisk(pinInput.trim())
    }
  }

  const handleShareDisk = () => {
    navigator.clipboard.writeText(window.location.href)
    toast.success(t('Ссылка на диск скопирована!'), {
      style: { background: '#333', color: '#fff' }
    })
  }

  const submitReview = async () => {
    if (!reviewText.trim()) {
      toast.error(t('Напишите пару слов в отзыве'));
      return;
    }
    try {
      await reviewsAPI.create({
        diskId: disk._id || disk.id,
        studioId: disk.studioId || null,
        photographerId: disk.photographerId || null,
        reviewType,
        rating,
        text: reviewText
      })
      toast.success(t('Спасибо за ваш отзыв!'), {
        style: { background: '#10B981', color: '#fff' }
      })
      setShowReviewModal(false)
      setReviewText('')
    } catch (error) {
      toast.error(t('Ошибка при отправке отзыва'))
    }
  }

  const toggleFavorite = async (e, photoId) => {
    e.stopPropagation()
    const newFavs = new Set(favorites)
    const isAdding = !newFavs.has(photoId)
    
    if (isAdding) {
      newFavs.add(photoId)
      toast.success(t('Фото добавлено в избранное!'), {
        style: { background: '#333', color: '#fff' },
        icon: '🤍'
      })
    } else {
      newFavs.delete(photoId)
    }
    setFavorites(newFavs)

    try {
      await disksAPI.toggleFavorite(slug, photoId)
    } catch (err) {
      console.error('Failed to toggle favorite', err)
      // Revert if API fails
      if (isAdding) newFavs.delete(photoId)
      else newFavs.add(photoId)
      setFavorites(new Set(newFavs))
    }
  }

  // Скачивание одного фото
  const handleDownload = async (e, photo) => {
    if (e) e.stopPropagation()
    const toastId = toast.loading(t('Начинаем загрузку...'), {
      style: { background: '#333', color: '#fff' }
    })
    
    try {
      const response = await fetch(resolveUrl(photo.url))
      const blob = await response.blob()
      const blobUrl = window.URL.createObjectURL(blob)
      
      const link = document.createElement('a')
      link.href = blobUrl
      link.download = photo.name || `photo-${photo.id}.jpg`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(blobUrl)
      
      toast.success(t('Фото скачано!'), { id: toastId })
    } catch (error) {
      console.error('Ошибка скачивания', error)
      toast.error(t('Не удалось скачать фото'), { id: toastId })
      window.open(resolveUrl(photo.url), '_blank')
    }
  }

  // Крутое скачивание всего архивом ZIP
  const handleDownloadAll = async () => {
    if (!disk?.photos?.length) return;
    
    const toastId = toast.loading(t('Собираем архив. Пожалуйста, подождите...'), {
      style: { background: '#333', color: '#fff' }
    });

    try {
      const zip = new JSZip();
      const folderName = disk.title || 'StudioFlow_Project';
      const folder = zip.folder(folderName);

      // Качаем все фотки параллельно и засовываем в архив
      const downloadPromises = disk.photos.map(async (photo, index) => {
        try {
          const response = await fetch(resolveUrl(photo.url));
          const blob = await response.blob();
          
          const ext = photo.url.split('.').pop() || 'jpg';
          const fileName = photo.name || `photo_${index + 1}.${ext}`;
          
          folder.file(fileName, blob);
        } catch (err) {
          console.error(`Ошибка при добавлении фото ${photo.id} в архив:`, err);
        }
      });

      // Ждем, пока все фотки скачаются
      await Promise.all(downloadPromises);

      toast.loading(t('Архивируем файлы...'), { id: toastId });

      // Генерируем сам ZIP
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const zipUrl = window.URL.createObjectURL(zipBlob);

      // Скачиваем ZIP клиенту
      const link = document.createElement('a');
      link.href = zipUrl;
      link.download = `${folderName}.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(zipUrl);

      toast.success(t('Архив успешно скачан!'), { id: toastId });
    } catch (error) {
      console.error('Ошибка создания архива', error);
      toast.error(t('Произошла ошибка при создании архива'), { id: toastId });
    }
  }

  if (loading) return (
    <div className="min-h-screen bg-[#080810] flex items-center justify-center">
      <div className="w-12 h-12 border-2 border-[var(--site-accent)] border-t-transparent rounded-full animate-spin" />
    </div>
  )

  if (requirePin) return (
    <div className="min-h-screen bg-[#080810] flex flex-col items-center justify-center text-white px-6">
      <div className="text-center site-fade-up max-w-sm w-full">
        <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mx-auto mb-6">
          <svg className="w-8 h-8 text-[var(--site-accent)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
        </div>
        <h2 className="text-3xl font-serif italic mb-2">{t('Защищенный диск')}</h2>
        <p className="text-[var(--site-muted)] mb-8 text-sm">
          {t('Введите ПИН-код, чтобы получить доступ к вашим фотографиям.')}
        </p>
        <form onSubmit={handlePinSubmit} className="space-y-4">
          <input
            type="password"
            className="input text-center text-2xl tracking-[0.5em] font-mono py-4"
            placeholder="****"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            autoFocus
          />
          {pinError && <p className="text-red-500 text-sm">{pinError}</p>}
          <button type="submit" className="btn btn-primary w-full py-4">
            {t('Открыть')}
          </button>
        </form>
      </div>
    </div>
  )

  if (!disk) return (
    <div className="min-h-screen bg-[#080810] flex flex-col items-center justify-center text-white px-6">
      <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-6">
        <X className="w-8 h-8 text-[var(--site-muted)]" />
      </div>
      <h2 className="text-3xl font-serif italic mb-2">{t('Проект не найден')}</h2>
      <p className="text-[var(--site-muted)] text-sm max-w-sm text-center">
        {t('Возможно, ссылка устарела, проект был удален или это индивидуальная съемка с ограниченным доступом.')}
      </p>
    </div>
  )

  return (
    <div className="min-h-screen bg-[#080810] text-[#f0ede8] font-sans selection:bg-[var(--site-accent)] selection:text-black">
      
      {/* Header / Nav */}
      <nav className={`fixed top-0 inset-x-0 z-40 transition-all duration-500 px-6 py-4 flex items-center justify-between ${
        scrolled ? 'bg-black/60 backdrop-blur-xl border-b border-white/10' : 'bg-transparent'
      }`}>
        <div className="font-serif italic text-xl tracking-wide">
          StudioFlow <span className="text-[var(--site-accent)]">Disk</span>
        </div>
        <div className="flex items-center gap-4">
           <button onClick={handleShareDisk} className="p-2 hover:bg-white/10 rounded-full transition-colors">
             <Share2 className="w-5 h-5" />
           </button>
           
           {/* Кнопка скачивания архива */}
           <button onClick={handleDownloadAll} className="hidden sm:flex items-center gap-2 btn btn-primary px-6 py-2">
             {t('Скачать всё')}
           </button>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative h-screen w-full overflow-hidden flex flex-col items-center justify-center text-center px-6">
        {disk.coverUrl ? (
          <img src={resolveUrl(disk.coverUrl)} className="absolute inset-0 w-full h-full object-cover opacity-60" />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#1a1a2e] to-[#080810]" />
        )}
        <div className="absolute inset-0 bg-black/40" />
        
        <div className="relative z-10 space-y-6 site-fade-up">
          <p className="text-xs uppercase tracking-[0.5em] text-[var(--site-accent)] font-medium">
            {new Date(disk.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}
          </p>
          <h1 className="site-title text-5xl md:text-7xl lg:text-8xl" style={{
            fontFamily: {
              elegant: 'Georgia, serif',
              universal: 'Inter, sans-serif',
              modern: 'Arial, sans-serif',
              classic: '"Times New Roman", serif',
              decorate: 'cursive',
              light: '"Helvetica Neue", sans-serif',
            }[disk.settings?.fontStyle || 'universal'] || undefined,
            fontWeight: {
              thin: 100,
              regular: 400,
              bold: 700,
            }[disk.settings?.titleWeight || 'regular'] || undefined
          }}>{disk.title}</h1>
          <p className="max-w-2xl mx-auto text-lg text-white/70 italic" style={{
            fontFamily: {
              elegant: 'Georgia, serif',
              universal: 'Inter, sans-serif',
              modern: 'Arial, sans-serif',
              classic: '"Times New Roman", serif',
              decorate: 'cursive',
              light: '"Helvetica Neue", sans-serif',
            }[disk.settings?.fontStyle || 'universal'] || undefined
          }}>
            {disk.description || t('Ваша уникальная фотосессия, сохраненная навсегда.')}
          </p>
        </div>

        <div className="absolute bottom-12 left-1/2 -translate-x-1/2 text-white/40 animate-bounce">
          <ChevronDown className="w-8 h-8" />
        </div>
      </section>

      {/* Toolbar */}
      <div className="sticky top-[72px] z-30 bg-[#080810]/80 backdrop-blur-md border-y border-white/10 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
           <div className="flex items-center gap-8">
              <button className="text-sm font-medium border-b-2 border-[var(--site-accent)] pb-1 transition-all">{t('Проект')}</button>
              <button className="text-sm font-medium text-white/40 hover:text-white transition-all">
                {t('Избранное')} {favorites.size > 0 && <span className="text-[var(--site-accent)]">({favorites.size})</span>}
              </button>
           </div>
           <div className="flex items-center gap-4 text-xs text-white/40">
             {t('Хранится до')} {(() => { const d = new Date(); d.setMonth(d.getMonth() + 1); return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }); })()} • {disk.photos?.length} {t('фото')}
           </div>
        </div>
      </div>

      {/* Gallery Grid */}
      <section className="max-w-7xl mx-auto px-6 py-20">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
           {disk.photos?.map((photo, i) => (
             <div 
               key={photo.id} 
               onClick={() => setActivePhoto(photo)}
               className={`relative overflow-hidden rounded-2xl group cursor-pointer border border-white/10 site-fade-up`}
               style={{ animationDelay: `${i * 0.05}s` }}
             >
                <img 
                  src={resolveUrl(photo.url)} 
                  alt={photo.name}
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" 
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                <div className="absolute top-4 right-4 flex gap-2 opacity-0 group-hover:opacity-100 translate-y-[-10px] group-hover:translate-y-0 transition-all duration-500">
                   <button 
                      onClick={(e) => toggleFavorite(e, photo.id)}
                      className="p-2 bg-white/10 backdrop-blur-md rounded-full border border-white/20 hover:bg-white/20"
                   >
                      <Heart className={`w-4 h-4 transition-colors ${favorites.has(photo.id) ? 'fill-red-500 text-red-500' : ''}`} />
                   </button>
                   <button 
                      onClick={(e) => handleDownload(e, photo)}
                      className="p-2 bg-white/10 backdrop-blur-md rounded-full border border-white/20 hover:bg-white/20"
                   >
                      <Download className="w-4 h-4" />
                   </button>
                </div>
             </div>
           ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="py-20 border-t border-white/10 text-center px-6">
          <div className="font-serif italic text-3xl mb-4">StudioFlow</div>
          <p className="text-[var(--site-muted)] text-sm mb-8">{t('Мы ценим то, что вы выбрали нас.')}</p>
          <div className="flex justify-center gap-6">
             <button onClick={() => setShowReviewModal(true)} className="btn btn-secondary px-8">
               {t('Оставить отзыв')}
             </button>
             <button onClick={() => navigate('/booking')} className="btn btn-primary px-8">
               {t('Заказать еще')}
             </button>
          </div>
      </footer>

      {/* Lightbox / Fullscreen Viewer */}
      {activePhoto && (
        <div 
          className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-sm site-fade-in flex items-center justify-center"
          onClick={() => setActivePhoto(null)}
        >
          <div className="relative flex items-center justify-center w-full h-full p-4 sm:p-12">
             <img 
               src={resolveUrl(activePhoto.url)} 
               className="max-w-[95vw] max-h-[85vh] object-contain rounded-md shadow-2xl site-scale-in"
               onClick={(e) => e.stopPropagation()}
               alt={activePhoto.name}
             />
             <div className="absolute top-6 left-6 text-xl font-serif italic text-white drop-shadow-md">
               {disk.title}
             </div>
             <div className="absolute top-6 right-6 flex items-center gap-4">
                <button onClick={(e) => toggleFavorite(e, activePhoto.id)} className="p-3 bg-white/10 backdrop-blur-md rounded-full hover:bg-white/20 transition-all">
                  <Heart className={`w-5 h-5 transition-colors ${favorites.has(activePhoto.id) ? 'fill-red-500 text-red-500' : 'text-white'}`} />
                </button>
                <button onClick={(e) => handleDownload(e, activePhoto)} className="p-3 bg-white/10 backdrop-blur-md rounded-full hover:bg-white/20 transition-all text-white">
                  <Download className="w-5 h-5" />
                </button>
                <button className="p-3 bg-white/10 backdrop-blur-md rounded-full hover:bg-white/20 transition-all text-white" onClick={() => setActivePhoto(null)}>
                  <X className="w-5 h-5" />
                </button>
             </div>
          </div>
        </div>
      )}

      {/* Модалка Отзыва */}
      {showReviewModal && (
        <div className="fixed inset-0 z-[110] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 site-fade-in">
          <div className="bg-[#12121a] border border-white/10 rounded-3xl p-8 max-w-md w-full relative site-scale-in">
            <button 
              onClick={() => setShowReviewModal(false)}
              className="absolute top-4 right-4 p-2 text-white/40 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            
            <h3 className="font-serif italic text-2xl text-white mb-2">{t('Оцените работу')}</h3>
            <p className="text-[var(--site-muted)] text-sm mb-6">
              {t('Понравились ли вам фотографии? Ваш отзыв поможет нам стать лучше.')}
            </p>

            {/* Выбор типа отзыва */}
            <div className="flex gap-3 mb-6">
              <button
                onClick={() => setReviewType('studio')}
                className={`flex-1 py-2.5 px-4 rounded-xl text-sm font-medium border transition-all ${
                  reviewType === 'studio'
                    ? 'border-[var(--site-accent)] bg-[var(--site-accent)]/10 text-[var(--site-accent)]'
                    : 'border-white/10 text-white/50 hover:border-white/30'
                }`}
              >
                {t('Отзыв студии')}
              </button>
              <button
                onClick={() => setReviewType('photographer')}
                className={`flex-1 py-2.5 px-4 rounded-xl text-sm font-medium border transition-all ${
                  reviewType === 'photographer'
                    ? 'border-[var(--site-accent)] bg-[var(--site-accent)]/10 text-[var(--site-accent)]'
                    : 'border-white/10 text-white/50 hover:border-white/30'
                }`}
              >
                {t('Отзыв фотографу')}
              </button>
            </div>

            <div className="flex gap-2 mb-6 justify-center">
              {[1, 2, 3, 4, 5].map((star) => (
                <button 
                  key={star} 
                  onClick={() => setRating(star)}
                  className="transition-transform hover:scale-110"
                >
                  <Star className={`w-8 h-8 ${rating >= star ? 'fill-[var(--site-accent)] text-[var(--site-accent)]' : 'text-white/20'}`} />
                </button>
              ))}
            </div>

            <textarea 
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              placeholder={t('Напишите ваш отзыв здесь...')}
              className="w-full bg-white/5 border border-white/10 rounded-xl p-4 text-white text-sm min-h-[120px] focus:border-[var(--site-accent)] outline-none mb-6 resize-none"
            />

            <button onClick={submitReview} className="w-full btn btn-primary py-3">
              {t('Отправить отзыв')}
            </button>
          </div>
        </div>
      )}

    </div>
  )
}