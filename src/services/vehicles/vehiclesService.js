import { normalizePlate } from '../../lib/search.js'
import { resolveActivePrincipal } from '../../features/auth/accessControl.js'
import * as repository from './vehiclesRepository.js'

const VEHICLE_TYPES = ['Moto', 'Carro', 'Camioneta']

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

export function validateVehicleValues(values = {}, { requireClient = true } = {}) {
  const plate = String(values.plate ?? '').trim().toUpperCase()
  const normalizedPlate = normalizePlate(plate)
  const clientId = String(values.clientId ?? '').trim()
  const type = String(values.type ?? '').trim()
  const brand = String(values.brand ?? '').trim()
  const model = String(values.model ?? '').trim()
  const color = String(values.color ?? '').trim()
  const observations = String(values.observations ?? '').trim()

  if (requireClient && !clientId) throw new Error('Selecciona el cliente del vehículo.')
  if (!normalizedPlate) throw new Error('La placa es obligatoria.')
  if (plate.length > 10 || !/^[A-Z0-9 ]+$/.test(plate)) throw new Error('La placa debe contener solo letras, números y espacios, con un máximo de 10 caracteres.')
  if (!VEHICLE_TYPES.includes(type)) throw new Error('Selecciona Moto, Carro o Camioneta.')
  if (!brand || brand.length > 60) throw new Error('La marca es obligatoria y no puede superar 60 caracteres.')
  if (!model || model.length > 60) throw new Error('El modelo es obligatorio y no puede superar 60 caracteres.')
  if (color.length > 40) throw new Error('El color no puede superar 40 caracteres.')
  if (observations.length > 500) throw new Error('Las observaciones no pueden superar 500 caracteres.')
  if (values.active !== undefined && typeof values.active !== 'boolean') throw new Error('El estado del vehículo no es válido.')

  return {
    client_id: clientId,
    plate,
    type,
    brand,
    model,
    color: color || null,
    observations: observations || null,
    ...(values.active === undefined ? {} : { active: values.active }),
  }
}

async function validateClientRelation(businessId, clientId, vehicleRepository) {
  const client = await vehicleRepository.findClient(businessId, clientId)
  if (!client || client.business_id !== businessId) throw new Error('El cliente seleccionado no pertenece a este negocio.')
  if (!client.active) throw new Error('Selecciona un cliente activo.')
}

export async function listVehicles(user, businessId, vehicleRepository = repository) {
  requireBusinessAccess(user, businessId)
  return vehicleRepository.listVehicles(businessId)
}

export async function createVehicle(user, businessId, values, vehicleRepository = repository) {
  requireBusinessAccess(user, businessId)
  const normalized = validateVehicleValues(values)
  delete normalized.active
  await validateClientRelation(businessId, normalized.client_id, vehicleRepository)
  return vehicleRepository.createVehicle({ ...normalized, business_id: businessId })
}

export async function updateVehicle(user, businessId, vehicleId, values, vehicleRepository = repository) {
  const principal = requireBusinessAccess(user, businessId)
  requireAdmin(principal)
  const normalized = validateVehicleValues(values)
  await validateClientRelation(businessId, normalized.client_id, vehicleRepository)
  return vehicleRepository.updateVehicle(businessId, vehicleId, normalized)
}

export async function deleteVehicle(user, businessId, vehicleId, vehicleRepository = repository) {
  const principal = requireBusinessAccess(user, businessId)
  requireAdmin(principal)
  return vehicleRepository.updateVehicle(businessId, vehicleId, { active: false })
}
