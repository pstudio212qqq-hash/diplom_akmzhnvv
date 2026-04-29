import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { 
  LogOut, 
  Camera, 
  LayoutDashboard, 
  ShoppingBag, 
  BarChart3, 
  Briefcase, 
  Users, 
  Building2,
  HardDrive,
  Star // иконка для отзывов
} from 'lucide-react'
import { useLanguage } from '../context/LanguageContext'
import LanguageToggle from './LanguageToggle'

export default function Layout() {
  const { user, logout } = useAuth()
  const { t } = useLanguage()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const role = user?.role || 'client'

  const navByRole = {
    superadmin: [
      { to: '/admin', label: t('Дашборд'), icon: <LayoutDashboard /> },
      { to: '/admin/directors', label: t('Директора'), icon: <Users /> },
    ],
    director: [
      { to: '/admin', label: t('Дашборд'), icon: <LayoutDashboard /> },
      { to: '/admin/studio', label: t('Моя студия'), icon: <Building2 /> },
      { to: '/admin/staff', label: t('Сотрудники'), icon: <Users /> },
      { to: '/admin/services', label: t('Услуги'), icon: <Briefcase /> },
      { to: '/admin/orders', label: t('Брони'), icon: <ShoppingBag /> },
      { to: '/admin/reviews', label: t('Отзывы'), icon: <Star /> },
      { to: '/admin/reports', label: t('Отчеты'), icon: <BarChart3 /> },
    ],
    manager: [
      { to: '/admin', label: t('Дашборд'), icon: <LayoutDashboard /> },
      { to: '/admin/orders', label: t('Брони'), icon: <ShoppingBag /> },
      { to: '/admin/reviews', label: t('Отзывы'), icon: <Star /> },
      { to: '/admin/reports', label: t('Отчеты'), icon: <BarChart3 /> },
    ],
    photographer: [
      { to: '/admin', label: t('Дашборд'), icon: <LayoutDashboard /> },
      { to: '/admin/orders', label: t('Заказы'), icon: <ShoppingBag /> },
      { to: '/admin/orders', label: t('Диски'), icon: <HardDrive /> }, // Вот это появилось у фотографа
    ],
  }

  const navItems = navByRole[role] || []
  const roleLabels = {
    superadmin: t('Суперадмин'),
    director: t('Директор'),
    manager: t('Менеджер'),
    photographer: t('Фотограф'),
    client: t('Клиент'),
  }
  const roleLabel = roleLabels[user?.role] || user?.role

  return (
    <div className="site-shell min-h-screen">
      {/* Sidebar */}
      <aside className="fixed left-0 top-0 h-full w-64 bg-[color:var(--site-glass)] backdrop-blur-xl border-r border-[color:var(--site-border)] p-6 z-40">
        <div className="flex items-center gap-3 mb-10 mt-2">
          <Camera className="w-8 h-8 text-[color:var(--site-accent)] pulse-glow rounded-full" />
          <h1 className="text-2xl site-title mt-1">StudioFlow</h1>
        </div>

        <nav className="space-y-2">
          {navItems.map((item, index) => (
            // Используем индекс в ключе, если пути (to) одинаковые, чтобы React не ругался
            <DashboardNavLink key={`${item.to}-${index}`} to={item.to} icon={item.icon}>
              {item.label}
            </DashboardNavLink>
          ))}
        </nav>

        <div className="absolute bottom-6 left-6 right-6">
          <div className="mb-4 flex items-center justify-center">
            <LanguageToggle compact />
          </div>
          <div className="p-4 bg-[color:rgba(255,255,255,0.03)] border border-[color:var(--site-border)] rounded-xl mb-4 backdrop-blur-md">
            <p className="text-sm font-bold text-[color:var(--site-ink)]">{user?.name}</p>
            <p className="text-xs text-[color:var(--site-muted)] mt-1">{user?.email}</p>
            <span className="inline-block mt-3 px-2 py-1 border border-[color:var(--site-border)] text-[color:var(--site-accent)] text-[10px] uppercase tracking-widest rounded-md bg-[color:rgba(200,165,92,0.05)]">
              {roleLabel}
            </span>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 text-red-500 hover:text-red-400 hover:bg-red-500/10 rounded-xl transition-all font-medium text-sm tracking-wide"
          >
            <LogOut size={18} />
            <span>{t('Выйти')}</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="ml-64 p-8">
        <Outlet />
      </main>
    </div>
  )
}

function DashboardNavLink({ to, icon, children }) {
  return (
    <NavLink
      to={to}
      end={to === '/admin'}
      className={({ isActive }) =>
        `flex items-center gap-3 px-4 py-3.5 rounded-xl transition-all duration-300 font-medium text-sm tracking-wide ${
          isActive
            ? 'bg-[color:rgba(200,165,92,0.08)] text-[color:var(--site-accent)] shadow-[inset_2px_0_0_var(--site-accent)]'
            : 'text-[color:var(--site-muted)] hover:bg-[color:rgba(255,255,255,0.04)] hover:text-[color:var(--site-ink)]'
        }`
      }
    >
      <span className="opacity-80">{icon}</span>
      <span>{children}</span>
    </NavLink>
  )
}