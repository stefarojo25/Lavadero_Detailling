import { ROLE_ADMIN, ROLE_EMPLOYEE, VALID_ROLES } from './authConstants.js'

function normalizeRole(role) {
  const value = String(role ?? '').trim().toUpperCase()
  if (value === 'ADMIN') return ROLE_ADMIN
  if (value === 'EMPLOYEE') return ROLE_EMPLOYEE
  return null
}

function resolveMembershipPrincipal(principal) {
  if (!principal?.membership) return null
  const membership = principal.membership
  const role = normalizeRole(membership.role)
  const businessId = membership.business_id
  if (!role || membership.status !== 'active' || !businessId) return null
  if (membership.business?.status && membership.business.status !== 'active') return null
  if (!principal.id || String(principal.id).trim() === '' || !principal.email) return null
  if (membership.user_id && membership.user_id !== principal.id) return null
  return {
    id: principal.id,
    email: principal.email,
    name: principal.name ?? principal.full_name ?? '',
    role,
    business_id: businessId,
    businessId,
    membershipId: membership.id,
    active: true,
    employeeId: role === ROLE_EMPLOYEE ? principal.id : null,
  }
}

export function resolveActivePrincipal(data, principal) {
  const membershipPrincipal = resolveMembershipPrincipal(principal)
  if (membershipPrincipal) {
    if (principal?.business_id && principal.business_id !== membershipPrincipal.business_id) return null
    if (data?.business?.business_id && data.business.business_id !== membershipPrincipal.business_id) return null
    if (data?.business?.active === false) return null
    return membershipPrincipal
  }

  const businessId = data?.business?.business_id
  const role = normalizeRole(principal?.role)
  if (!role || !VALID_ROLES.includes(role) || principal.active !== true || !principal.id || !principal.email || !businessId || principal.business_id !== businessId || data?.business?.active === false) return null
  if (role === ROLE_ADMIN) return { ...principal, role, business_id: businessId, businessId, active: true, employeeId: null }
  if (role === ROLE_EMPLOYEE) {
    const employee = Array.isArray(data?.employees)
      ? data.employees.find((item) => item.id === principal.id && item.business_id === businessId)
      : null
    if (employee && (!employee.active || employee.role !== ROLE_EMPLOYEE)) return null
    if (employee && employee.email?.trim().toLowerCase() !== principal.email.trim().toLowerCase()) return null
    return { ...principal, role, business_id: businessId, businessId, active: true, employeeId: principal.id }
  }
  return null
}

export function isActivePrincipal(data, principal) {
  return Boolean(resolveActivePrincipal(data, principal))
}
