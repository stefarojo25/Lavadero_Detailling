import { requireSupabase } from '../../lib/supabase.js'

const VEHICLE_COLUMNS = 'id, business_id, client_id, plate, type, brand, model, color, observations, active, created_at, updated_at'
const PAGE_SIZE = 1000

function mapVehicle(row) {
  return {
    id: row.id,
    business_id: row.business_id,
    clientId: row.client_id,
    plate: row.plate,
    type: row.type,
    brand: row.brand,
    model: row.model,
    color: row.color ?? '',
    observations: row.observations ?? '',
    active: row.active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export async function listVehicles(businessId) {
  const client = requireSupabase()
  const rows = []
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await client
      .from('vehicles')
      .select(VEHICLE_COLUMNS)
      .eq('business_id', businessId)
      .order('plate')
      .range(from, from + PAGE_SIZE - 1)
    if (error) throw new Error(`No fue posible consultar los vehículos: ${error.message}`)
    rows.push(...(data ?? []).map(mapVehicle))
    if (!data || data.length < PAGE_SIZE) return rows
  }
}

export async function findClient(businessId, clientId) {
  const client = requireSupabase()
  const { data, error } = await client
    .from('clients')
    .select('id, business_id, active')
    .eq('business_id', businessId)
    .eq('id', clientId)
    .maybeSingle()
  if (error) throw new Error(`No fue posible verificar el cliente seleccionado: ${error.message}`)
  return data
}

export async function createVehicle(values) {
  const client = requireSupabase()
  const { data, error } = await client.from('vehicles').insert(values).select(VEHICLE_COLUMNS).single()
  if (error) throw new Error(`No fue posible registrar el vehículo: ${error.message}`)
  return mapVehicle(data)
}

export async function updateVehicle(businessId, vehicleId, values) {
  const client = requireSupabase()
  const { data, error } = await client
    .from('vehicles')
    .update(values)
    .eq('business_id', businessId)
    .eq('id', vehicleId)
    .select(VEHICLE_COLUMNS)
    .maybeSingle()
  if (error) throw new Error(`No fue posible actualizar el vehículo: ${error.message}`)
  if (!data) throw new Error('No se encontró el vehículo en este negocio o no tienes permisos para modificarlo.')
  return mapVehicle(data)
}

export async function deleteVehicle(businessId, vehicleId) {
  const client = requireSupabase()
  const { data, error } = await client
    .from('vehicles')
    .delete()
    .eq('business_id', businessId)
    .eq('id', vehicleId)
    .select('id')
    .maybeSingle()
  if (error) throw new Error(`No fue posible eliminar el vehículo: ${error.message}`)
  if (!data) throw new Error('No se encontró el vehículo en este negocio o no tienes permisos para eliminarlo.')
}
