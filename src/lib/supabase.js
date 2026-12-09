import { createClient } from '@supabase/supabase-js'

const env = import.meta.env ?? {}
const supabaseUrl = String(env.VITE_SUPABASE_URL ?? '').trim()
const supabasePublishableKey = String(env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim()

export const supabaseConfigurationError =
  !supabaseUrl || !supabasePublishableKey
    ? 'Falta configurar VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY en .env.local.'
    : null

let preferredStorage = 'session'
let activeStorage = null

export function setRememberSession(remember) {
  preferredStorage = remember ? 'local' : 'session'
  activeStorage = null
}

const sessionStorageAdapter = {
  getItem(key) {
    if (typeof window === 'undefined') return null
    const persistentValue = window.localStorage.getItem(key)
    if (persistentValue !== null) {
      activeStorage = 'local'
      return persistentValue
    }
    const temporaryValue = window.sessionStorage.getItem(key)
    if (temporaryValue !== null) {
      activeStorage = 'session'
      return temporaryValue
    }
    return null
  },
  setItem(key, value) {
    if (typeof window === 'undefined') return
    const storageName = activeStorage ?? preferredStorage
    const target = storageName === 'local' ? window.localStorage : window.sessionStorage
    const other = storageName === 'local' ? window.sessionStorage : window.localStorage
    other.removeItem(key)
    target.setItem(key, value)
    activeStorage = storageName
  },
  removeItem(key) {
    if (typeof window === 'undefined') return
    window.localStorage.removeItem(key)
    window.sessionStorage.removeItem(key)
    activeStorage = null
  },
}

export const supabase = supabaseConfigurationError
  ? null
  : createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        storage: sessionStorageAdapter,
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })

export function requireSupabase() {
  if (!supabase) throw new Error(supabaseConfigurationError)
  return supabase
}
