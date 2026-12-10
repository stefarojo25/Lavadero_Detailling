import { useEffect, useRef, useState } from 'react'
import { AuthContext } from './authContext.js'
import { requireSupabase, setRememberSession, supabaseConfigurationError, supabase } from '../../lib/supabase.js'

const EMPTY_AUTH_STATE = {
  session: null,
  authUser: null,
  profile: null,
  memberships: [],
  business: null,
  user: null,
  loading: true,
  status: 'loading',
  error: null,
}
const VALID_ROLES = new Set(['ADMIN', 'EMPLOYEE'])

function safeAuthUser(user) {
  if (!user?.id) return null
  return { id: user.id, email: user.email ?? '' }
}

function makePrincipal(authUser, profile, membership) {
  return {
    id: authUser.id,
    email: authUser.email,
    name: profile.full_name,
    role: membership.role === 'ADMIN' ? 'admin' : 'employee',
    business_id: membership.business_id,
    businessId: membership.business_id,
    membershipId: membership.id,
    active: true,
    businessName: membership.business.name,
    employeeId: membership.role === 'EMPLOYEE' ? authUser.id : null,
    membership,
  }
}

async function readVerifiedAccess(session) {
  const client = requireSupabase()
  const authUser = safeAuthUser(session?.user)
  if (!authUser) {
    return { status: 'unauthenticated', authUser: null, profile: null, memberships: [], business: null, user: null }
  }

  const [{ data: profile, error: profileError }, { data: membershipRows, error: membershipsError }] = await Promise.all([
    client.from('profiles').select('id, full_name, phone').eq('id', authUser.id).maybeSingle(),
    client
      .from('business_memberships')
      .select('id, business_id, user_id, role, status')
      .eq('user_id', authUser.id)
      .eq('status', 'active'),
  ])
  if (profileError) throw new Error(`No fue posible verificar el perfil: ${profileError.message}`)
  if (membershipsError) throw new Error(`No fue posible verificar las membresías: ${membershipsError.message}`)

  if (!profile || profile.id !== authUser.id) {
    return { status: 'profile_missing', authUser, profile: null, memberships: [], business: null, user: null }
  }

  const activeMemberships = (membershipRows ?? []).filter(
    (membership) =>
      membership.user_id === authUser.id &&
      membership.status === 'active' &&
      VALID_ROLES.has(membership.role) &&
      Boolean(membership.business_id),
  )
  if (activeMemberships.length === 0) {
    return { status: 'no_membership', authUser, profile, memberships: [], business: null, user: null }
  }

  const businessIds = [...new Set(activeMemberships.map((membership) => membership.business_id))]
  const { data: businesses, error: businessesError } = await client
    .from('businesses')
    .select('id, name, status')
    .in('id', businessIds)
  if (businessesError) throw new Error(`No fue posible verificar los negocios: ${businessesError.message}`)

  const businessById = new Map((businesses ?? []).map((business) => [business.id, business]))
  const availableMemberships = activeMemberships
    .map((membership) => ({ ...membership, business: businessById.get(membership.business_id) ?? null }))
    .filter((membership) => membership.business?.status === 'active')

  if (availableMemberships.length === 0) {
    return { status: 'business_unavailable', authUser, profile, memberships: [], business: null, user: null }
  }
  if (availableMemberships.length > 1) {
    return { status: 'select_business', authUser, profile, memberships: availableMemberships, business: null, user: null }
  }

  const membership = availableMemberships[0]
  return {
    status: 'ready',
    authUser,
    profile,
    memberships: availableMemberships,
    business: membership.business,
    user: makePrincipal(authUser, profile, membership),
  }
}

export function AuthProvider({ children }) {
  const [authState, setAuthState] = useState(EMPTY_AUTH_STATE)
  const requestRef = useRef({ key: null, promise: null, result: null })
  const revisionRef = useRef(0)
  const mountedRef = useRef(false)
  const authEventSeenRef = useRef(false)
  const syncSessionRef = useRef(null)
  const clearAuthStateRef = useRef(null)
  const businessCreationRef = useRef({ userId: null, promise: null, result: null })

  function clearAuthState(status = 'unauthenticated', error = null) {
    revisionRef.current += 1
    requestRef.current = { key: null, promise: null, result: null }
    businessCreationRef.current = { userId: null, promise: null, result: null }
    setAuthState({ ...EMPTY_AUTH_STATE, loading: false, status, error })
  }
  function syncSession(session) {
    if (!session?.user) {
      clearAuthState()
      return Promise.resolve(null)
    }

    const key = `${session.user.id}:${session.expires_at ?? ''}`
    if (businessCreationRef.current.userId && businessCreationRef.current.userId !== session.user.id) {
      businessCreationRef.current = { userId: null, promise: null, result: null }
    }
    if (requestRef.current.key === key) {
      if (requestRef.current.promise) return requestRef.current.promise
      return Promise.resolve(requestRef.current.result)
    }

    const revision = ++revisionRef.current
    const safeUser = safeAuthUser(session.user)
    setAuthState((current) => ({
      ...current,
      session: { user: safeUser, expires_at: session.expires_at ?? null },
      authUser: safeUser,
      loading: true,
      status: 'loading',
      error: null,
    }))

    let promise
    promise = readVerifiedAccess(session)
      .then((access) => {
        if (!mountedRef.current || revision !== revisionRef.current) return null
        setAuthState({
          session: { user: safeUser, expires_at: session.expires_at ?? null },
          ...access,
          loading: false,
          error: null,
        })
        requestRef.current = { key, promise: null, result: access }
        return access
      })
      .catch((error) => {
        if (!mountedRef.current || revision !== revisionRef.current) return null
        setAuthState({
          session: { user: safeUser, expires_at: session.expires_at ?? null },
          authUser: safeUser,
          profile: null,
          memberships: [],
          business: null,
          user: null,
          loading: false,
          status: 'error',
          error: error instanceof Error ? error.message : 'No fue posible verificar el acceso.',
        })
        requestRef.current = { key: null, promise: null, result: null }
        return null
      })
      .finally(() => {
        if (requestRef.current.key === key && requestRef.current.promise === promise) {
          requestRef.current = { ...requestRef.current, promise: null }
        }
      })

    requestRef.current = { key, promise, result: null }
    return promise
  }
  useEffect(() => {
    clearAuthStateRef.current = clearAuthState
    syncSessionRef.current = syncSession
  })

  useEffect(() => {
    mountedRef.current = true
    authEventSeenRef.current = false
    if (!supabase) {
      clearAuthStateRef.current?.('unconfigured', supabaseConfigurationError)
      return () => { mountedRef.current = false }
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      authEventSeenRef.current = true
      if (event === 'SIGNED_OUT' || !session) {
        clearAuthStateRef.current?.()
        return
      }
      window.setTimeout(() => {
        if (mountedRef.current) void syncSessionRef.current?.(session)
      }, 0)
    })

    supabase.auth.getSession().then(({ data, error }) => {
      if (!mountedRef.current || authEventSeenRef.current) return
      if (error) {
        clearAuthStateRef.current?.('error', 'No fue posible recuperar la sesión. Comprueba tu conexión e inténtalo de nuevo.')
        return
      }
      void syncSessionRef.current?.(data.session)
    }).catch(() => {
      if (!mountedRef.current || authEventSeenRef.current) return
      clearAuthStateRef.current?.('error', 'No fue posible recuperar la sesión. Comprueba tu conexión e inténtalo de nuevo.')
    })

    return () => {
      mountedRef.current = false
      subscription.unsubscribe()
    }
  }, [])

  async function login({ email, password, remember }) {
    setRememberSession(Boolean(remember))
    const client = requireSupabase()
    const { data, error } = await client.auth.signInWithPassword({
      email: String(email ?? '').trim(),
      password,
    })
    if (error) throw new Error('No se pudo iniciar sesión. Verifica las credenciales y que la cuenta esté habilitada.')
    await syncSession(data.session)
    return safeAuthUser(data.user)
  }

  async function signUp({ fullName, email, password }) {
    if (authState.authUser) throw new Error('Ya existe una sesi\u00f3n activa. Contin\u00faa con el registro del negocio.')
    setRememberSession(false)
    const client = requireSupabase()
    const { data, error } = await client.auth.signUp({
      email: String(email ?? '').trim(),
      password,
      options: {
        data: { full_name: String(fullName ?? '').trim() },
        emailRedirectTo: `${window.location.origin}/registro`,
      },
    })
    if (error || !data.user) {
      throw new Error('No fue posible crear la cuenta. Verifica los datos e inténtalo nuevamente; si ya tienes una cuenta, inicia sesión.')
    }
    if (Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      throw new Error('No fue posible completar el registro. Si ya tienes una cuenta, inicia sesión.')
    }
    if (data.session) await syncSession(data.session)
    return {
      email: data.user.email ?? String(email ?? '').trim(),
      requiresEmailConfirmation: !data.session || !data.user.email_confirmed_at,
    }
  }

  async function verifyEmailConfirmation() {
    const client = requireSupabase()
    const { data, error } = await client.auth.getUser()
    if (error || !data.user) throw new Error('No encontramos una sesi\u00f3n confirmada. Abre el enlace que enviamos a tu correo e inténtalo de nuevo.')
    if (!data.user.email_confirmed_at) throw new Error('Confirma tu correo antes de registrar el negocio.')
    const { data: sessionData, error: sessionError } = await client.auth.getSession()
    if (sessionError || !sessionData.session) throw new Error('No hay una sesi\u00f3n activa. Inicia sesión nuevamente para continuar.')
    await syncSession(sessionData.session)
  }

  async function createBusiness({ businessName, businessPhone, businessWhatsapp }) {
    const client = requireSupabase()
    const { data: authData, error: authError } = await client.auth.getUser()
    if (authError || !authData.user) throw new Error('Inicia sesión para continuar con el registro del negocio.')
    if (!authData.user.email_confirmed_at) throw new Error('Confirma tu correo antes de registrar el negocio.')
    const userId = authData.user.id
    const existingRequest = businessCreationRef.current
    if (existingRequest.userId === userId && existingRequest.promise) return existingRequest.promise
    if (existingRequest.userId === userId && existingRequest.result) return existingRequest.result

    const promise = (async () => {
      const { data, error } = await client.functions.invoke('create-business', {
        body: {
          businessName: String(businessName ?? '').trim(),
          businessPhone: String(businessPhone ?? '').trim() || null,
          businessWhatsapp: String(businessWhatsapp ?? '').trim() || null,
        },
      })

      if (error) {
        let functionMessage = null
        if (typeof error.context?.json === 'function') {
          try {
            const response = typeof error.context.clone === 'function' ? error.context.clone() : error.context
            const payload = await response.json()
            if (typeof payload?.error === 'string') functionMessage = payload.error
          } catch {
            functionMessage = null
          }
        }
        throw new Error(functionMessage ?? 'No fue posible comunicarse con el servicio de registro. Verifica la conexión e inténtalo nuevamente.')
      }

      return data
    })()

    businessCreationRef.current = { userId, promise, result: null }
    try {
      const result = await promise
      if (businessCreationRef.current.promise === promise) {
        businessCreationRef.current = { userId, promise: null, result }
      }
      return result
    } catch (error) {
      if (businessCreationRef.current.promise === promise) {
        businessCreationRef.current = { userId: null, promise: null, result: null }
      }
      throw error
    }
  }

  async function logout() {
    const client = requireSupabase()
    const { error } = await client.auth.signOut({ scope: 'local' })
    clearAuthState()
    if (error) throw new Error(`No fue posible cerrar completamente la sesión: ${error.message}`)
  }

  function selectBusiness(membershipId) {
    if (authState.status !== 'select_business' || !authState.profile || !authState.authUser) {
      throw new Error('No hay una selección de negocio pendiente.')
    }
    const membership = authState.memberships.find((item) => item.id === membershipId && item.business?.status === 'active')
    if (!membership) throw new Error('El negocio seleccionado no pertenece a una membresía activa de esta cuenta.')
    setAuthState((current) => ({
      ...current,
      status: 'ready',
      business: membership.business,
      user: makePrincipal(current.authUser, current.profile, membership),
      error: null,
    }))
  }

  async function refreshSession() {
    const client = requireSupabase()
    const { data, error } = await client.auth.getSession()
    if (error) throw new Error(`No fue posible recuperar la sesión: ${error.message}`)
    requestRef.current = { key: null, promise: null, result: null }
    return syncSession(data.session)
  }

  async function recoverPassword(email) {
    const client = requireSupabase()
    const { error } = await client.auth.resetPasswordForEmail(String(email ?? '').trim(), {
      redirectTo: `${window.location.origin}/login`,
    })
    if (error) throw new Error('No fue posible iniciar la recuperación. Verifica el correo e inténtalo nuevamente.')
  }

  async function updatePassword(newPassword) {
    const client = requireSupabase()
    if (typeof newPassword !== 'string' || newPassword.length < 8 || newPassword.length > 128) {
      throw new Error('La contraseña debe tener entre 8 y 128 caracteres.')
    }
    const { error } = await client.auth.updateUser({ password: newPassword })
    if (error) throw new Error('No fue posible actualizar la contraseña.')
  }

  async function updateSession(session) {
    if (!session?.user) {
      clearAuthState()
      return null
    }
    return syncSession(session)
  }

  return (
    <AuthContext.Provider value={{ ...authState, login, signUp, verifyEmailConfirmation, createBusiness, logout, selectBusiness, refreshSession, recoverPassword, updatePassword, updateSession }}>
      {children}
    </AuthContext.Provider>
  )
}
