import assert from 'node:assert/strict'
import test from 'node:test'
import { createClient, updateClient } from './clientsService.js'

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
    createClient: async (values) => {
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
