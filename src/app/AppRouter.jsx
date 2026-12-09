import { Link, Navigate, Outlet, Route, Routes, useNavigate } from 'react-router-dom'
import AuthLayout from '../layouts/AuthLayout.jsx'
import PublicLayout from '../layouts/PublicLayout.jsx'
import { useAuth } from '../features/auth/useAuth.js'
import AgendaPage from '../pages/Agenda/index.jsx'
import CashPage from '../pages/Cash/index.jsx'
import ClientsPage from '../pages/Clients/index.jsx'
import DashboardPage from '../pages/Dashboard/index.jsx'
import EmployeesPage from '../pages/Employees/index.jsx'
import InventoryPage from '../pages/Inventory/index.jsx'
import LoginPage from '../pages/Login/index.jsx'
import RegisterPage, { RegistrationStatusPage } from '../pages/Register.jsx'
import OrdersPage from '../pages/Orders/index.jsx'
import PublicVehiclePage from '../pages/PublicVehicle/index.jsx'
import ReportsPage from '../pages/Reports/index.jsx'
import ServicesPage from '../pages/Services/index.jsx'
import SettingsPage from '../pages/Settings/index.jsx'
import { ROUTES } from './routes.js'

function AuthStatus({ title, message, children }) {
  return (
    <main className="grid min-h-screen place-items-center bg-[#0B1120] px-4 py-10 text-[#F8FAFC]">
      <section className="w-full max-w-xl rounded-2xl border border-white/10 bg-[#111827] p-6 shadow-2xl sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-300">Lavado Detailling</p>
        <h1 className="mt-3 text-xl font-semibold">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-slate-300">{message}</p>
        {children}
      </section>
    </main>
  )
}

function BusinessAccessGate() {
  const navigate = useNavigate()
  const { authUser, user, status, memberships, selectBusiness, logout, refreshSession, error } = useAuth()

  async function handleLogout() {
    try {
      await logout()
    } finally {
      navigate(ROUTES.LOGIN, { replace: true })
    }
  }

  if (status === 'select_business') {
    return (
      <AuthStatus title="Selecciona un negocio" message="Tu cuenta tiene más de una membresía activa. Elige explícitamente el espacio de trabajo al que quieres entrar.">
        <div className="mt-5 grid gap-3">
          {memberships.map((membership) => (
            <button
              key={membership.id}
              type="button"
              onClick={() => selectBusiness(membership.id)}
              className="rounded-xl border border-white/10 bg-slate-800 px-4 py-3 text-left transition hover:border-blue-400/60 hover:bg-slate-700"
            >
              <span className="block font-medium">{membership.business.name}</span>
              <span className="mt-1 block text-xs text-slate-300">{membership.role === 'ADMIN' ? 'Administrador' : 'Empleado'}</span>
            </button>
          ))}
        </div>
        <button type="button" onClick={() => void handleLogout()} className="mt-5 text-sm font-medium text-blue-300 hover:text-blue-200">Cerrar sesión</button>
      </AuthStatus>
    )
  }

  if (status === 'no_membership' || status === 'profile_missing' || status === 'business_unavailable') {
    const message = status === 'no_membership'
      ? 'La sesión es válida, pero esta cuenta no tiene una membresía activa. Un administrador del negocio debe habilitar el acceso.'
      : status === 'profile_missing'
        ? 'La sesión es válida, pero no se encontró el perfil requerido. El acceso a los módulos del negocio está bloqueado.'
        : 'No hay un negocio activo asociado a las membresías de esta cuenta.'

    return (
      <AuthStatus title="Acceso al negocio no disponible" message={message}>
        <p className="mt-4 text-xs text-slate-400">{authUser?.email}</p>
        {status === 'no_membership' && <Link to={ROUTES.REGISTER} className="mt-5 block rounded-lg bg-blue-600 px-4 py-2 text-center text-sm font-semibold hover:bg-blue-500">Registrar mi negocio</Link>}
        <button type="button" onClick={() => void handleLogout()} className="mt-5 rounded-lg border border-white/10 px-4 py-2 text-sm hover:bg-slate-800">Cerrar sesión</button>
      </AuthStatus>
    )
  }

  if (status === 'error') {
    return (
      <AuthStatus title="No se pudo verificar el acceso" message={error ?? 'Intenta nuevamente cuando haya conexión.'}>
        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" onClick={() => void refreshSession().catch(() => {})} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold hover:bg-blue-500">Reintentar</button>
          <button type="button" onClick={() => void handleLogout()} className="rounded-lg border border-white/10 px-4 py-2 text-sm hover:bg-slate-800">Cerrar sesión</button>
        </div>
      </AuthStatus>
    )
  }

  if (!user || status !== 'ready') {
    return <AuthStatus title="Verificando sesión" message="Estamos comprobando tu perfil y la membresía del negocio." />
  }

  return (
    <AuthStatus title="Autenticación conectada" message="La sesión, el rol y el negocio se verificaron en Supabase. Los módulos operativos siguen usando almacenamiento local y no se mostrarán aquí para evitar mezclar datos entre negocios antes de migrarlos.">
      <div className="mt-5 rounded-xl border border-white/10 bg-slate-800/70 p-4 text-sm">
        <p className="font-medium">{user.businessName ?? user.business_id}</p>
        <p className="mt-1 text-slate-300">{user.name} · {user.role === 'admin' ? 'Administrador' : 'Empleado'}</p>
      </div>
      <button type="button" onClick={() => void handleLogout()} className="mt-5 rounded-lg border border-white/10 px-4 py-2 text-sm hover:bg-slate-800">Cerrar sesión</button>
    </AuthStatus>
  )
}

function PrivateRoute() {
  const { authUser, loading } = useAuth()
  if (loading) return <AuthStatus title="Cargando sesión" message="Verificando el acceso seguro." />
  return authUser ? <BusinessAccessGate /> : <Navigate to={ROUTES.LOGIN} replace />
}

function AppRouter() {
  const { authUser, user, loading } = useAuth()
  const isAdmin = user?.role === 'admin'

  return (
    <Routes>
      <Route path={ROUTES.LOGIN} element={loading ? <AuthStatus title="Cargando sesión" message="Verificando el acceso seguro." /> : authUser ? <Navigate to="/" replace /> : <AuthLayout />}>
        <Route index element={<LoginPage />} />
      </Route>
      <Route path={ROUTES.REGISTER} element={loading ? <AuthStatus title="Cargando sesión" message="Verificando el acceso seguro." /> : <AuthLayout />}>
        <Route index element={<RegisterPage />} />
        <Route path="estado" element={<RegistrationStatusPage />} />
      </Route>
      <Route element={<PrivateRoute />}>
        <Route path="/" element={<Navigate to={ROUTES.DASHBOARD} replace />} />
        <Route path={ROUTES.DASHBOARD} element={<DashboardPage />} />
        <Route path={ROUTES.AGENDA} element={<AgendaPage />} />
        <Route path={ROUTES.CLIENTS} element={<ClientsPage />} />
        <Route path={ROUTES.SERVICES} element={<ServicesPage />} />
        <Route path={ROUTES.ORDERS} element={<OrdersPage />} />
        <Route element={isAdmin ? <Outlet /> : <Navigate to={ROUTES.DASHBOARD} replace />}>
          <Route path={ROUTES.INVENTORY} element={<InventoryPage />} />
          <Route path={ROUTES.CASH} element={<CashPage />} />
          <Route path={ROUTES.REPORTS} element={<ReportsPage />} />
          <Route path={ROUTES.EMPLOYEES} element={<EmployeesPage />} />
          <Route path={ROUTES.SETTINGS} element={<SettingsPage />} />
        </Route>
      </Route>
      <Route path={ROUTES.PUBLIC_VEHICLE} element={<PublicLayout />}><Route index element={<PublicVehiclePage />} /></Route>
      <Route path="*" element={<Navigate to={authUser ? ROUTES.DASHBOARD : ROUTES.LOGIN} replace />} />
    </Routes>
  )
}

export default AppRouter
