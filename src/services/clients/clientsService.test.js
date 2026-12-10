import assert from 'node:assert/strict'
import test from 'node:test'
import { createClient, createClientWithVehicles, deleteClient, searchClientsPage, updateClient } from './clientsService.js'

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

test('createClient validates and scopes the row to the authenticated business', async () => {
  let inserted
  const fakeRepository = {
    createClientWithVehicles: async ({ businessId: receivedBusinessId, client, vehicles }) => {
      assert.equal(receivedBusinessId, businessId)
      assert.deepEqual(vehicles, [])
      const values = { ...client, business_id: receivedBusinessId }
      inserted = values
      return values
    },
  }

  await createClient(employee, businessId, { fullName: '  Ana  Pérez ', phone: ' 3001234567 ' }, fakeRepository)

  assert.deepEqual(inserted, {
    first_name: 'Ana',
    last_name: 'Pérez',
    phone: '3001234567',
    address: null,
    whatsapp: null,
    observations: null,
    business_id: businessId,
  })
  assert.equal('email' in inserted, false)
  assert.equal('document' in inserted, false)
})

test('updateClient rejects employee role and a mismatched business', async () => {
  const fakeRepository = { updateClient: async () => assert.fail('repository must not be called') }

  await assert.rejects(updateClient(employee, businessId, 'client-a', { firstName: 'Ana', phone: '123' }, fakeRepository), /administrador/i)
  await assert.rejects(createClient(admin, 'business-b', { firstName: 'Ana', phone: '123' }, fakeRepository), /membresía activa/i)
})

test('createClientWithVehicles validates and submits the whole aggregate once', async () => {
  let submitted
  const fakeRepository = {
    createClientWithVehicles: async (values) => {
      submitted = values
      return { id: 'client-a', ...values.client }
    },
  }

  await createClientWithVehicles(
    employee,
    businessId,
    { fullName: ' Ana Pérez ', phone: ' 3001234567 ', active: false },
    [{ plate: 'abc 123', type: 'Carro', brand: 'Mazda', model: '3', active: false }],
    fakeRepository,
  )

  assert.equal(submitted.businessId, businessId)
  assert.deepEqual(submitted.client, {
    first_name: 'Ana',
    last_name: 'Pérez',
    phone: '3001234567',
    address: null,
    whatsapp: null,
    observations: null,
  })
  assert.deepEqual(submitted.vehicles, [{
    plate: 'ABC 123',
    type: 'Carro',
    brand: 'Mazda',
    model: '3',
    color: null,
    observations: null,
  }])
})

test('createClientWithVehicles rejects invalid vehicles before writing', async () => {
  const fakeRepository = { createClientWithVehicles: async () => assert.fail('repository must not be called') }

  await assert.rejects(
    createClientWithVehicles(employee, businessId, { fullName: 'Ana Pérez', phone: '123' }, [
      { plate: 'ABC-123', type: 'Carro', brand: 'Mazda', model: '3' },
    ], fakeRepository),
    /placa debe contener/i,
  )
})

test('deleteClient is an admin-only deactivation, not a physical delete', async () => {
  let updated
  const fakeRepository = {
    updateClient: async (...args) => { updated = args },
    deleteClient: async () => assert.fail('clients must not be physically deleted'),
  }

  await deleteClient(admin, businessId, 'client-a', fakeRepository)

  assert.deepEqual(updated, [businessId, 'client-a', { active: false }])
  await assert.rejects(deleteClient(employee, businessId, 'client-a', fakeRepository), /administrador/i)
})

test('searchClientsPage scopes the paginated search to the active business', async () => {
  let received
  const expected = { items: [], totalCount: 0 }
  const fakeRepository = {
    searchClientsPage: async (...args) => { received = args; return expected },
  }
  const filters = { query: 'Pérez +57', active: true, page: 2, pageSize: 25 }

  assert.equal(await searchClientsPage(employee, businessId, filters, fakeRepository), expected)
  assert.deepEqual(received, [businessId, filters])
  await assert.rejects(searchClientsPage(employee, 'business-b', filters, fakeRepository), /membresía activa/i)
})
