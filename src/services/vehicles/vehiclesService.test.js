import assert from 'node:assert/strict'
import test from 'node:test'
import { createVehicle, deleteVehicle, updateVehicle, validateVehicleValues } from './vehiclesService.js'
import { matchesClientSearch, matchesVehiclePlate } from '../../lib/search.js'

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

test('client search ignores accents and case and matches phone and WhatsApp', () => {
  const client = { firstName: 'José', lastName: 'Muñoz', phone: '300-123-4567', whatsapp: '+57 311 765 4321' }

  assert.equal(matchesClientSearch(client, 'jose munoz'), true)
  assert.equal(matchesClientSearch(client, '300123'), true)
  assert.equal(matchesClientSearch(client, '311765'), true)
})

test('vehicle creation always starts active and validates the allowed types', async () => {
  let inserted
  const fakeRepository = {
    findClient: async (foundBusinessId, clientId) => ({ id: clientId, business_id: foundBusinessId, active: true }),
    createVehicle: async (values) => { inserted = values; return values },
  }

  await createVehicle(employee, businessId, {
    clientId: 'client-a', plate: ' abc 123 ', type: 'Carro', brand: 'Mazda', model: '3', active: false,
  }, fakeRepository)

  assert.equal(inserted.plate, 'ABC 123')
  assert.equal('active' in inserted, false)
  assert.throws(() => validateVehicleValues({
    clientId: 'client-a', plate: 'ABC123', type: 'Bus', brand: 'Brand', model: 'Model',
  }), /Selecciona Moto, Carro o Camioneta/i)
})

test('deleteVehicle is an admin-only deactivation', async () => {
  let updated
  const fakeRepository = {
    updateVehicle: async (...args) => { updated = args },
    deleteVehicle: async () => assert.fail('vehicles must not be physically deleted'),
  }

  await deleteVehicle(admin, businessId, 'vehicle-a', fakeRepository)

  assert.deepEqual(updated, [businessId, 'vehicle-a', { active: false }])
  await assert.rejects(deleteVehicle(employee, businessId, 'vehicle-a', fakeRepository), /administrador/i)
})
