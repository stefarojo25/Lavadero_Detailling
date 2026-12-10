import { resolveActivePrincipal } from './accessControl.js'

export async function authenticateUser() {
  throw new Error('La autenticación local fue retirada. Usa el inicio de sesión de Supabase Auth.')
}

export async function verifyPassword() {
  return false
}

export async function hashEmployeePassword() {
  throw new Error('Las contraseñas no se crean ni almacenan desde el frontend. Usa una invitación o alta gestionada por Supabase Auth.')
}

export function validateStoredSession(data, storedPrincipal) {
  return resolveActivePrincipal(data, storedPrincipal)
}
