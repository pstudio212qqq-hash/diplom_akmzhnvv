import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { AuthProvider, useAuth } from './context/AuthContext'
import { LanguageProvider } from './context/LanguageContext'
import Login from './pages/Login'
import Register from './pages/Register'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import Dashboard from './pages/Dashboard'
import Orders from './pages/Orders'
import Reports from './pages/Reports'
import Services from './pages/Services'
import Staff from './pages/Staff'
import StudioProfile from './pages/StudioProfile'
import Directors from './pages/Directors'
import Layout from './components/Layout'
import SiteLayout from './components/SiteLayout'
import About from './pages/site/About'
import Booking from './pages/site/Booking'
import Gallery from './pages/site/Gallery'
import Contacts from './pages/site/Contacts'
import Profile from './pages/site/Profile'
import DiskManagement from './pages/DiskManagement'
import PublicDisk from './pages/site/PublicDisk'
import Reviews from './pages/Reviews'


function PrivateRoute({ children }) {
  const { user, loading } = useAuth()
  if (loading) {
    return null
  }
  if (!user) {
    return <Navigate to="/login" />
  }
  if (user.role === 'client') {
    return <Navigate to="/booking" />
  }
  return children
}

function ClientRoute({ children }) {
  const { user, loading } = useAuth()
  if (loading) {
    return null
  }
  if (!user) {
    return <Navigate to="/login" />
  }
  if (user.role !== 'client') {
    return <Navigate to="/admin" />
  }
  return children
}

function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <BrowserRouter>
          <Toaster position="top-right" />
          <Routes>
            <Route path="/" element={<SiteLayout />}>
              <Route index element={<About />} />
              <Route path="booking" element={<Booking />} />
              <Route path="gallery" element={<Gallery />} />
              <Route path="contacts" element={<Contacts />} />
              <Route path="profile" element={<ClientRoute><Profile /></ClientRoute>} />
            </Route>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/admin" element={<PrivateRoute><Layout /></PrivateRoute>}>
              <Route index element={<Dashboard />} />
              <Route path="orders" element={<Orders />} />
              <Route path="services" element={<Services />} />
              <Route path="reports" element={<Reports />} />
              <Route path="studio" element={<StudioProfile />} />
              <Route path="staff" element={<Staff />} />
              <Route path="directors" element={<Directors />} />
              <Route path="disk/:orderId" element={<DiskManagement />} />
              <Route path="reviews" element={<Reviews />} />
            </Route>
            <Route path="/disk/:slug" element={<PublicDisk />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </LanguageProvider>
  )
}

export default App
