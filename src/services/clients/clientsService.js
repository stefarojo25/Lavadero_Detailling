import { resolveActivePrincipal } from '../../features/auth/accessControl.js'
import { validateVehicleValues } from '../vehicles/vehiclesService.js'
import * as repository from './clientsRepository.js'

function requireBusinessAccess(user, businessId) {
  const principal = resolveActivePrincipal({ business: { business_id: businessId, active: true } }, user)
  if (!principal || principal.business_id !== businessId) {
    throw new Error('La sesión no tiene una membresía activa para este negocio.')
  }
  return principal
}

function requireAdmin(principal) {
  if (principal.role !== 'admin') throw new Error('Esta acción requiere permisos de administrador.')
}

function normalizeClientValues(values = {}) {
  const fullName = String(values.fullName ?? '').trim().replace(/\s+/g, ' ')
  const [firstNameFromFullName = '', ...lastNameParts] = fullName.split(' ')
  const firstName = String(values.firstName ?? firstNameFromFullName).trim().replace(/\s+/g, ' ')
  const lastName = String(values.lastName ?? lastNameParts.join(' ')).trim().replace(/\s+/g, ' ')
  const phone = String(values.phone ?? '').trim()
  const address = String(values.address ?? '').trim()
  const whatsapp = String(values.whatsapp ?? '').trim()
  const observations = String(values.observations ?? '').trim()

  if (!firstName) throw new Error('El nombre completo es obligatorio.')
  if (firstName.length > 140 || lastName.length > 140) throw new Error('El nombre no puede superar 140 caracteres.')
  if (!phone) throw new Error('El teléfono es obligatorio.')
  if (phone.length > 30) throw new Error('El teléfono no puede superar 30 caracteres.')
  if (address.length > 160) throw new Error('La dirección no puede superar 160 caracteres.')
  if (whatsapp.length > 30) throw new Error('WhatsApp no puede superar 30 caracteres.')
  if (observations.length > 500) throw new Error('Las observaciones no pueden superar 500 caracteres.')
  if (values.active !== undefined && typeof values.active !== 'boolean') throw new Error('El estado del cliente no es válido.')

  return {
    first_name: firstName,
    last_name: lastName,
    phone,
    address: address || null,
    whatsapp: whatsapp || null,
    observations: observations || null,
    ...(values.active === undefined ? {} : { active: values.active }),
  }
}

export async function createClient(user, businessId, values, clientRepository = repository) {
  return createClientWithVehicles(user, businessId, values, [], clientRepository)
}

export async function createClientWithVehicles(user, businessId, values, vehicleValues = [], clientRepository = repository) {
  requireBusinessAccess(user, businessId)
  const normalizedClient = normalizeClientValues(values)
  delete normalizedClient.active
  if (!Array.isArray(vehicleValues)) throw new Error('La lista de vehículos no es válida.')

  const normalizedVehicles = vehicleValues.map((vehicle) => {
    const normalized = validateVehicleValues(vehicle, { requireClient: false })
    delete normalized.client_id
    delete normalized.active
    return normalized
  })

  return clientRepository.createClientWithVehicles({
    businessId,
    client: normalizedClient,
    vehicles: normalizedVehicles,
  })
}

export async function updateClient(user, businessId, clientId, values, clientRepository = repository) {
  const principal = requireBusinessAccess(user, businessId)
  requireAdmin(principal)
  return clientRepository.updateClient(businessId, clientId, normalizeClientValues(values))
}

export async function deleteClient(user, businessId, clientId, clientRepository = repository) {
  const principal = requireBusinessAccess(user, businessId)
  requireAdmin(principal)
  return clientRepository.updateClient(businessId, clientId, { active: false })
}

export async function searchClientsPage(user, businessId, filters, clientRepository = repository) {
  requireBusinessAccess(user, businessId)
  return clientRepository.searchClientsPage(businessId, filters)
}
