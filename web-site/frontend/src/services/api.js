import axios from 'axios'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api'
const normalizedApiUrl = API_URL.replace(/\/$/, '')
export const API_PUBLIC_URL = normalizedApiUrl.endsWith('/api')
  ? normalizedApiUrl.slice(0, -4)
  : normalizedApiUrl

const api = axios.create({
  baseURL: normalizedApiUrl,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Request interceptor
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('accessToken')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Response interceptor
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config

    // Skip retry/redirect logic for auth routes
    const isAuthRoute = originalRequest.url.includes('/auth/login') || 
                       originalRequest.url.includes('/auth/register') ||
                       originalRequest.url.includes('/auth/refresh')

    if (error.response?.status === 401 && !originalRequest._retry && !isAuthRoute) {
      originalRequest._retry = true

      try {
        const refreshToken = localStorage.getItem('refreshToken')
        if (!refreshToken) throw new Error('No refresh token')
        
        const { data } = await axios.post(`${API_URL}/auth/refresh`, { refreshToken })

        localStorage.setItem('accessToken', data.accessToken)
        originalRequest.headers.Authorization = `Bearer ${data.accessToken}`

        return api(originalRequest)
      } catch (err) {
        localStorage.clear()
        window.location.href = '/login'
        return Promise.reject(err)
      }
    }

    return Promise.reject(error)
  }
)

// Auth API
export const authAPI = {
  login: (credentials) => api.post('/auth/login', credentials),
  register: (data) => api.post('/auth/register', data),
  forgotPassword: (data) => api.post('/auth/forgot-password', data),
  resetPassword: (data) => api.post('/auth/reset-password', data),
  refreshToken: (refreshToken) => api.post('/auth/refresh', { refreshToken }),
}

// Orders API
export const ordersAPI = {
  getAll: () => api.get('/orders'),
  getById: (id) => api.get(`/orders/${id}`),
  create: (data) => api.post('/orders', data),
  update: (id, data) => api.put(`/orders/${id}`, data),
  delete: (id) => api.delete(`/orders/${id}`),
}

// Users API
export const usersAPI = {
  getAll: (params) => api.get('/users', { params }),
  getById: (id) => api.get(`/users/${id}`),
  create: (data) => api.post('/users', data),
  update: (id, data) => api.put(`/users/${id}`, data),
  delete: (id) => api.delete(`/users/${id}`),
  updateAvailability: (data) => api.patch('/users/me/availability', data),
}

// Reports API
export const reportsAPI = {
  getSummary: () => api.get('/reports/summary'),
  getStatistics: (params) => api.get('/reports/statistics', { params }),
  exportPDF: () => api.get('/reports/export/pdf', { responseType: 'blob' }),
  exportCSV: () => api.get('/reports/export/csv', { responseType: 'blob' }),
}

// Services API
export const servicesAPI = {
  getAll: () => api.get('/services'),
  getPublic: (params) => api.get('/services/public', { params }),
  getById: (id) => api.get(`/services/${id}`),
  create: (data) => api.post('/services', data),
  update: (id, data) => api.put(`/services/${id}`, data),
  delete: (id) => api.delete(`/services/${id}`),
}

export const studiosAPI = {
  getAll: (params) => api.get('/studios', { params }),
  getById: (id) => api.get(`/studios/${id}`),
  getMine: () => api.get('/studios/mine'),
  create: (data) => api.post('/studios', data),
  update: (id, data) => api.put(`/studios/${id}`, data),
  getAvailability: (params) => api.get('/studios/availability', { params }),
  getAvailablePhotographers: (id, params) => api.get(`/studios/${id}/available-photographers`, { params }),
  uploadLocation: (id, file) => {
    const formData = new FormData()
    formData.append('file', file)
    return api.post(`/studios/${id}/locations/upload`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
  deleteLocation: (id, locationId) => api.delete(`/studios/${id}/locations/${locationId}`),
}

export const galleryAPI = {
  getPublic: (params) => api.get('/gallery', { params }),
  getMine: () => api.get('/gallery/mine'),
  upload: (file) => {
    const formData = new FormData()
    formData.append('file', file)
    return api.post('/gallery', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
  delete: (id) => api.delete(`/gallery/${id}`),
}

export const disksAPI = {
  getByOrder: (orderId) => api.get(`/disks/order/${orderId}`),
  update: (orderId, data) => api.put(`/disks/order/${orderId}`, data),
  upload: (orderId, file, isCover = false) => {
    const formData = new FormData()
    formData.append('file', file)
    return api.post(`/disks/upload/${orderId}?isCover=${isCover}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
  view: (slug, pin = null) => api.get(`/disks/view/${slug}`, { params: { pin } }),
  share: (orderId) => api.post(`/disks/share/${orderId}`),
  toggleFavorite: (slug, photoId) => api.post(`/disks/${slug}/favorite/${photoId}`),
}

export const reviewsAPI = {
  create: (data) => api.post('/reviews', data),
  getAll: (params) => api.get('/reviews', { params }),
  getPublic: (params) => api.get('/reviews/public', { params }),
  togglePublish: (id) => api.patch(`/reviews/${id}/publish`),
}

  // Chat API
export const chatAPI = {
  getMessages: (orderId) => api.get(`/chat/${orderId}`),
  markAsRead: (orderId) => api.post(`/chat/${orderId}/read`),
  getUnreadCounts: () => api.get('/chat/unread/counts'),
  sendMessage: (orderId, data) => api.post(`/chat/${orderId}`, data),
}

export default api
