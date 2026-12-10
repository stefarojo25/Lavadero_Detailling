import { requireSupabase } from '../../lib/supabase.js'

const CLIENT_COLUMNS = 'id, business_id, first_name, last_name, phone, address, whatsapp, observations, active, created_at, updated_at'

function mapClient(row) {
  return {
    id: row.id,
    business_id: row.business_id,
    firstName: row.first_name,
    lastName: row.last_name ?? '',
    phone: row.phone,
    address: row.address ?? '',
    whatsapp: row.whatsapp ?? '',
    observations: row.observations ?? '',
    active: row.active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export async function createClientWithVehicles({ businessId, client: clientValues, vehicles }) {
  const client = requireSupabase()
  const { data, error } = await client.rpc('create_client_with_vehicles', {
    p_business_id: businessId,
    p_first_name: clientValues.first_name,
    p_last_name: clientValues.last_name,
    p_phone: clientValues.phone,
    p_address: clientValues.address,
    p_whatsapp: clientValues.whatsapp,
    p_observations: clientValues.observations,
    p_vehicles: vehicles,
  })
  if (error) {
    const message = error.code === '23505'
      ? 'Ya existe un vehículo con esa placa en este negocio.'
      : error.message
    throw new Error(`No fue posible registrar el cliente y sus vehículos: ${message}`)
  }
  if (!data || typeof data !== 'object') throw new Error('Supabase no devolvió el cliente registrado.')
  return mapClient(data)
}

export async function updateClient(businessId, clientId, values) {
  const client = requireSupabase()
  const { data, error } = await client
    .from('clients')
    .update(values)
    .eq('business_id', businessId)
    .eq('id', clientId)
    .select(CLIENT_COLUMNS)
    .maybeSingle()
  if (error) throw new Error(`No fue posible actualizar el cliente: ${error.message}`)
  if (!data) throw new Error('No se encontró el cliente en este negocio o no tienes permisos para modificarlo.')
  return mapClient(data)
}

export async function searchClientsPage(businessId, filters = {}) {
  const client = requireSupabase()
  const pageSize = filters.pageSize ?? 25
  const page = filters.page ?? 1
  const { data, error } = await client.rpc('search_clients_page', {
    p_business_id: businessId,
    p_query: String(filters.query ?? ''),
    p_active: filters.active ?? null,
    p_page_size: pageSize,
    p_page: page,
  })
  if (error) throw new Error(`No fue posible consultar los clientes: ${error.message}`)
  const result = Array.isArray(data) ? data[0] : null
  if (!result || !Array.isArray(result.items)) throw new Error('Supabase devolvió una página de clientes no válida.')
  return {
    items: result.items.map(mapClient),
    totalCount: Number(result.total_count),
  }
}
