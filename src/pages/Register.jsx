import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Building2, Mail, Phone, UserRound } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Button from '../components/ui/Button.jsx'
import TextField from '../components/ui/TextField.jsx'
import { useAuth } from '../features/auth/useAuth.js'
import { ROUTES } from '../app/routes.js'

const INITIAL_VALUES = {
  fullName: '',
  email: '',
  password: '',
  confirmPassword: '',
  businessName: '',
  businessPhone: '',
  businessWhatsapp: '',
}

function StatusPanel({ title, children }) {
  return (
    <section className="rounded-[18px] border border-white/12 bg-[#111827]/85 p-5 shadow-[0_24px_70px_rgba(2,6,23,0.42)] backdrop-blur-xl sm:p-7">
      <h2 className="text-lg font-semibold text-[#F8FAFC]">{title}</h2>
      <div className="mt-3 space-y-4 text-sm leading-6 text-[#CBD5E1]">{children}</div>
    </section>
  )
}

function AuthStatusPanel({ title, message, onRetry, retryLabel = 'Reintentar' }) {
  return (
    <StatusPanel title={title}>
      <p>{message}</p>
      {onRetry && <Button type="button" onClick={onRetry}>{retryLabel}<ArrowRight size={16} /></Button>}
      <Link to={ROUTES.LOGIN} className="block text-sm font-medium text-blue-300 hover:text-blue-200">Volver al inicio de sesión</Link>
    </StatusPanel>
  )
}

function RegisterPage() {
  const navigate = useNavigate()
  const { authUser, status, loading, signUp, verifyEmailConfirmation, createBusiness, refreshSession, logout } = useAuth()
  const [values, setValues] = useState(INITIAL_VALUES)
  const [stage, setStage] = useState('account')
  const [confirmationEmail, setConfirmationEmail] = useState('')
  const [notice, setNotice] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [verifyBeforeRetry, setVerifyBeforeRetry] = useState(false)
  const submitLockRef = useRef(false)

  useEffect(() => {
    if (authUser && (status === 'ready' || status === 'select_business')) {
      navigate('/', { replace: true })
    }
  }, [authUser, navigate, status])

  async function handleCreateBusiness() {
    setNotice('')
    setIsSubmitting(true)
    try {
      const result = await createBusiness(values)
      try {
        await refreshSession()
      } catch {
        // Business creation succeeded; the status page refreshes access without resubmitting it.
      }
      navigate(`${ROUTES.REGISTER}/estado`, {
        replace: true,
        state: { created: true, businessName: result?.business?.name ?? values.businessName.trim() },
      })
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'No fue posible registrar el negocio.')
      setVerifyBeforeRetry(true)
      try {
        const access = await refreshSession()
        if (access?.status === 'ready' || access?.status === 'select_business') {
          navigate(`${ROUTES.REGISTER}/estado`, {
            replace: true,
            state: { created: true, businessName: access.business?.name ?? values.businessName.trim() },
          })
        } else if (access?.status === 'no_membership') {
          setVerifyBeforeRetry(false)
        }
      } catch {
        // Keep creation disabled until the user can verify whether the server completed it.
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleRegister(event) {
    event.preventDefault()
    if (submitLockRef.current) return
    submitLockRef.current = true
    setNotice('')
    setIsSubmitting(true)
    try {
      const fullName = values.fullName.trim()
      if (fullName.length < 2) throw new Error('Ingresa tu nombre completo.')
      if (values.password !== values.confirmPassword) throw new Error('Las contraseñas no coinciden.')
      const result = await signUp({ fullName, email: values.email.trim(), password: values.password })
      setConfirmationEmail(result.email)
      setValues((current) => ({ ...current, password: '', confirmPassword: '' }))
      if (result.requiresEmailConfirmation) {
        setStage('confirmation')
        return
      }
      setStage('business')
      await handleCreateBusiness()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'No fue posible completar el registro.')
    } finally {
      submitLockRef.current = false
      setIsSubmitting(false)
    }
  }

  async function handleBusinessSubmit(event) {
    event.preventDefault()
    if (submitLockRef.current || verifyBeforeRetry) return
    submitLockRef.current = true
    try {
      await handleCreateBusiness()
    } finally {
      submitLockRef.current = false
    }
  }

  async function handleConfirmEmail() {
    setIsSubmitting(true)
    setNotice('')
    try {
      await verifyEmailConfirmation()
      setStage('business')
      setVerifyBeforeRetry(false)
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'No fue posible verificar el correo.')
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleVerifyBeforeRetry() {
    setIsSubmitting(true)
    setNotice('')
    try {
      const access = await refreshSession()
      if (access?.status === 'ready' || access?.status === 'select_business') {
        navigate(`${ROUTES.REGISTER}/estado`, {
          replace: true,
          state: { created: true, businessName: access.business?.name ?? values.businessName.trim() },
        })
      } else if (access?.status === 'no_membership') {
        setVerifyBeforeRetry(false)
        setNotice('No se encontró un negocio creado. Ya puedes volver a intentarlo.')
      } else {
        setNotice('Todavía no fue posible verificar el registro. Inténtalo nuevamente cuando vuelva la conexión.')
      }
    } catch {
      setNotice('Todavía no fue posible verificar el registro. Inténtalo nuevamente cuando vuelva la conexión.')
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleLogout() {
    try {
      await logout()
      navigate(ROUTES.LOGIN, { replace: true })
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'No fue posible cerrar la sesión.')
    }
  }

  function updateValue(event) {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  if (loading) {
    return <StatusPanel title="Verificando sesión"><p>Comprobando si tu cuenta ya está vinculada a un negocio.</p></StatusPanel>
  }

  if (authUser && status === 'error') {
    return <AuthStatusPanel title="No se pudo verificar tu acceso" message="La cuenta inició sesión, pero no pudimos comprobar su perfil o membresía. Reintenta desde la pantalla de acceso antes de continuar." onRetry={() => { void refreshSession().catch(() => {}) }} />
  }

  if (authUser && status !== 'no_membership' && stage !== 'confirmation') {
    return (
      <StatusPanel title="Cuenta ya autenticada">
        <p>Esta cuenta ya tiene una sesión. No crearemos otra cuenta; continúa al estado de acceso.</p>
        <Button type="button" onClick={() => navigate('/', { replace: true })}>Continuar<ArrowRight size={16} /></Button>
      </StatusPanel>
    )
  }

  if (stage === 'confirmation') {
    return (
      <StatusPanel title="Confirma tu correo">
        <p>Enviamos un enlace de confirmación a <strong className="text-[#F8FAFC]">{confirmationEmail}</strong>. Confirma la dirección antes de registrar el negocio. No se intentará crear el negocio mientras el correo siga pendiente.</p>
        {notice && <p role="alert" className="rounded-xl border border-red-400/20 bg-red-400/10 px-3.5 py-3 text-red-200">{notice}</p>}
        <Button type="button" disabled={isSubmitting} onClick={() => void handleConfirmEmail()}>{isSubmitting ? 'Verificando…' : 'Ya confirmé mi correo'}<ArrowRight size={16} /></Button>
        <Link to={ROUTES.LOGIN} className="block text-sm font-medium text-blue-300 hover:text-blue-200">Volver al inicio de sesión</Link>
      </StatusPanel>
    )
  }

  const hasAuthenticatedAccount = Boolean(authUser && status === 'no_membership')

  return (
    <section className="rounded-[18px] border border-white/12 bg-[#111827]/85 p-5 shadow-[0_24px_70px_rgba(2,6,23,0.42)] backdrop-blur-xl sm:p-7">
      <div className="mb-5">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-300">{hasAuthenticatedAccount ? 'Completar registro' : 'Crear negocio'}</p>
        <h2 className="mt-2 text-xl font-semibold text-[#F8FAFC]">{hasAuthenticatedAccount ? 'Registra tu negocio' : 'Cuenta del administrador'}</h2>
        <p className="mt-2 text-sm leading-5 text-[#94A3B8]">{hasAuthenticatedAccount ? 'Tu cuenta ya existe y no tiene un negocio activo. Completa estos datos para continuar.' : 'Crea la cuenta que iniciará la administración del negocio.'}</p>
      </div>

      <form className="space-y-4" onSubmit={hasAuthenticatedAccount ? handleBusinessSubmit : handleRegister}>
        {!hasAuthenticatedAccount && <>
          <TextField id="fullName" name="fullName" label="Nombre completo" type="text" autoComplete="name" minLength={2} maxLength={160} value={values.fullName} onChange={updateValue} required icon={<UserRound size={17} />} inputClassName="rounded-xl border-white/10 bg-[#1E293B] text-[#F8FAFC] placeholder:text-[#94A3B8]" />
          <TextField id="email" name="email" label="Correo electrónico" type="email" autoComplete="email" maxLength={254} value={values.email} onChange={updateValue} required icon={<Mail size={17} />} inputClassName="rounded-xl border-white/10 bg-[#1E293B] text-[#F8FAFC] placeholder:text-[#94A3B8]" />
          <TextField id="password" name="password" label="Contraseña" type="password" autoComplete="new-password" minLength={8} maxLength={128} value={values.password} onChange={updateValue} required icon={<span className="text-xs font-bold">•••</span>} inputClassName="rounded-xl border-white/10 bg-[#1E293B] text-[#F8FAFC] placeholder:text-[#94A3B8]" />
          <TextField id="confirmPassword" name="confirmPassword" label="Confirmar contraseña" type="password" autoComplete="new-password" minLength={8} maxLength={128} value={values.confirmPassword} onChange={updateValue} required icon={<span className="text-xs font-bold">•••</span>} inputClassName="rounded-xl border-white/10 bg-[#1E293B] text-[#F8FAFC] placeholder:text-[#94A3B8]" />
        </>}
        <TextField id="businessName" name="businessName" label="Nombre del negocio" type="text" autoComplete="organization" minLength={1} maxLength={160} value={values.businessName} onChange={updateValue} required icon={<Building2 size={17} />} inputClassName="rounded-xl border-white/10 bg-[#1E293B] text-[#F8FAFC] placeholder:text-[#94A3B8]" />
        <TextField id="businessPhone" name="businessPhone" label="Teléfono del negocio (opcional)" type="tel" autoComplete="tel" maxLength={160} value={values.businessPhone} onChange={updateValue} icon={<Phone size={17} />} inputClassName="rounded-xl border-white/10 bg-[#1E293B] text-[#F8FAFC] placeholder:text-[#94A3B8]" />
        <TextField id="businessWhatsapp" name="businessWhatsapp" label="WhatsApp del negocio (opcional)" type="tel" autoComplete="tel" maxLength={160} value={values.businessWhatsapp} onChange={updateValue} icon={<Phone size={17} />} inputClassName="rounded-xl border-white/10 bg-[#1E293B] text-[#F8FAFC] placeholder:text-[#94A3B8]" />
        {notice && <p role="alert" className="rounded-xl border border-red-400/20 bg-red-400/10 px-3.5 py-3 text-sm text-red-200">{notice}</p>}
        {verifyBeforeRetry && <Button type="button" variant="secondary" disabled={isSubmitting} onClick={() => void handleVerifyBeforeRetry()}>{isSubmitting ? 'Verificando…' : 'Verificar si el negocio ya se creó'}</Button>}
        <Button type="submit" className="w-full" disabled={isSubmitting || verifyBeforeRetry}>
          {isSubmitting ? 'Procesando…' : hasAuthenticatedAccount ? 'Registrar negocio' : 'Crear cuenta y negocio'}
          {!isSubmitting && <ArrowRight size={16} />}
        </Button>
      </form>
      {hasAuthenticatedAccount
        ? <button type="button" onClick={() => void handleLogout()} className="mt-4 text-sm font-medium text-blue-300 hover:text-blue-200">Cerrar sesión</button>
        : <p className="mt-5 text-center text-xs text-[#94A3B8]">¿Ya tienes una cuenta? <Link to={ROUTES.LOGIN} className="font-medium text-blue-300 hover:text-blue-200">Inicia sesión</Link></p>}
    </section>
  )
}

export function RegistrationStatusPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { authUser, user, status, loading, refreshSession } = useAuth()
  const [checking, setChecking] = useState(false)
  const [notice, setNotice] = useState('')

  async function verifyStatus() {
    setChecking(true)
    setNotice('')
    try {
      const access = await refreshSession()
      if (access?.status === 'ready' || access?.status === 'select_business') {
        setNotice('El registro quedó verificado.')
      } else if (access?.status === 'no_membership') {
        setNotice('La cuenta todavía no tiene un negocio activo. Puedes volver al formulario para intentarlo.')
      } else {
        setNotice('No fue posible verificar el estado. Inténtalo nuevamente.')
      }
    } catch {
      setNotice('No fue posible verificar el estado. Comprueba tu conexión e inténtalo nuevamente.')
    } finally {
      setChecking(false)
    }
  }

  if (loading) return <StatusPanel title="Verificando registro"><p>Consultando el perfil y la membresía del negocio.</p></StatusPanel>
  if (!authUser) {
    return <AuthStatusPanel title="Inicia sesión para continuar" message="No hay una sesión activa asociada al registro. Inicia sesión con la cuenta que registraste." />
  }
  if (status === 'ready') {
    return (
      <StatusPanel title={location.state?.created ? 'Negocio registrado' : 'Cuenta vinculada a un negocio'}>
        <p>{location.state?.created ? 'El negocio y la membresía de administrador se crearon y verificaron correctamente.' : 'Esta cuenta ya tiene acceso a un negocio.'}</p>
        <p className="font-medium text-[#F8FAFC]">{user?.businessName ?? location.state?.businessName}</p>
        <p>Los módulos operativos continúan bloqueados mientras usan datos locales.</p>
        <Button type="button" onClick={() => navigate('/', { replace: true })}>Continuar<ArrowRight size={16} /></Button>
      </StatusPanel>
    )
  }
  if (status === 'select_business') {
    return <AuthStatusPanel title="La cuenta ya tiene negocios" message="No crearemos otro negocio desde este flujo. Continúa a la pantalla de selección de negocio." onRetry={() => navigate('/', { replace: true })} retryLabel="Continuar" />
  }
  if (status === 'error') {
    return <AuthStatusPanel title="No se pudo verificar el registro" message="La cuenta está autenticada, pero no pudimos confirmar su membresía. El registro no se repetirá automáticamente." onRetry={() => void verifyStatus()} retryLabel={checking ? 'Verificando…' : 'Verificar nuevamente'} />
  }
  if (location.state?.created) {
    return (
      <StatusPanel title="Negocio registrado; falta verificar el acceso">
        <p>El servicio confirmó la creación. Estamos esperando poder actualizar el perfil y la membresía. No vuelvas a enviar el formulario.</p>
        {notice && <p role="status">{notice}</p>}
        <Button type="button" disabled={checking} onClick={() => void verifyStatus()}>{checking ? 'Verificando…' : 'Verificar acceso nuevamente'}<ArrowRight size={16} /></Button>
      </StatusPanel>
    )
  }
  return <AuthStatusPanel title="Completa el registro del negocio" message="La cuenta no tiene una membresía activa. Regresa al formulario para registrar el negocio." onRetry={() => navigate(ROUTES.REGISTER, { replace: true })} retryLabel="Registrar negocio" />
}

export default RegisterPage
