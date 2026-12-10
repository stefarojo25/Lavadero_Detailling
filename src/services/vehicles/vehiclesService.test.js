import assert from 'node:assert/strict'
import test from 'node:test'
import { createVehicle, updateVehicle } from './vehiclesService.js'
import { matchesVehiclePlate } from '../../lib/search.js'

const businessId = 'business-a'
const admin = {
  id: 'user-a',
  email: 'admin@example.com',
  membership: { id: 'membership-a', user_id: 'user-a', business_id: businessId, role: 'ADMIN', status: 'active', business: { status: 'active' } },
}
const employee = {
  ...admin,
  membership: { ...admin.membership, role: 'EMPLOYEE' },
}

test('createVehicle normalizes plate and associates it within the authorized business', async () => {
  let inserted
  const fakeRepository = {
    findClient: async (foundBusinessId, clientId) => ({ id: clientId, business_id: foundBusinessId, active: true }),
    createVehicle: async (values) => {
      inserted = values
      return values
    },
  }

  await createVehicle(employee, businessId, { clientId: 'client-a', plate: 'abc 123', type: 'Carro', brand: 'Mazda', model: '3' }, fakeRepository)

  assert.equal(inserted.plate, 'ABC 123')
  assert.equal(inserted.client_id, 'client-a')
  assert.equal(inserted.business_id, businessId)
})

test('vehicle creation rejects cross-business clients and employee edits', async () => {
  const crossTenantRepository = {
    findClient: async () => ({ id: 'client-b', business_id: 'business-b', active: true }),
    createVehicle: async () => assert.fail('vehicle must not be inserted'),
  }
  const values = { clientId: 'client-b', plate: 'ABC123', type: 'Carro', brand: 'Mazda', model: '3' }

  await assert.rejects(createVehicle(employee, businessId, values, crossTenantRepository), /no pertenece a este negocio/i)
  await assert.rejects(updateVehicle(employee, businessId, 'vehicle-a', values, crossTenantRepository), /administrador/i)
})

test('plate search matches spaced and unspaced plate formats', () => {
  const vehicles = [{ clientId: 'client-a', plate: 'ABC 123' }]

  assert.equal(matchesVehiclePlate(vehicles, 'client-a', 'ABC123'), true)
  assert.equal(matchesVehiclePlate(vehicles, 'client-a', 'ABC 123'), true)
  assert.equal(matchesVehiclePlate(vehicles, 'client-b', 'ABC123'), false)
})
