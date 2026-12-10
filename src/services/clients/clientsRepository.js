import { requireSupabase } from '../../lib/supabase.js'

const CLIENT_COLUMNS = 'id, business_id, first_name, last_name, phone, address, whatsapp, observations, active, created_at, updated_at'
const PAGE_SIZE = 1000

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

export async function listClients(businessId) {
  const client = requireSupabase()
  const rows = []
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await client
      .from('clients')
      .select(CLIENT_COLUMNS)
      .eq('business_id', businessId)
      .order('first_name')
      .order('last_name')
      .range(from, from + PAGE_SIZE - 1)
    if (error) throw new Error(`No fue posible consultar los clientes: ${error.message}`)
    rows.push(...(data ?? []).map(mapClient))
    if (!data || data.length < PAGE_SIZE) return rows
  }
}

export async function createClient(values) {
  const client = requireSupabase()
  const { data, error } = await client.from('clients').insert(values).select(CLIENT_COLUMNS).single()
  if (error) throw new Error(`No fue posible registrar el cliente: ${error.message}`)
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

export async function deleteClient(businessId, clientId) {
  const client = requireSupabase()
  const { data, error } = await client
    .from('clients')
    .delete()
    .eq('business_id', businessId)
    .eq('id', clientId)
    .select('id')
    .maybeSingle()
  if (error) throw new Error(`No fue posible eliminar el cliente: ${error.message}`)
  if (!data) throw new Error('No se encontró el cliente en este negocio o no tienes permisos para eliminarlo.')
}
