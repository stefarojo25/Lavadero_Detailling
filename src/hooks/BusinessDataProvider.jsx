import { useEffect, useRef, useState } from 'react'
import { BusinessDataContext } from './businessDataContext.js'
import { useAuth } from '../features/auth/useAuth.js'
import { isActivePrincipal } from '../features/auth/accessControl.js'
import * as service from '../services/businessService.js'
import { readPhotoFile as readStoredPhotoFile, removePhotoFile, storePhotoFile, validatePhotoFile } from '../services/photoStorage.js'
import * as clientsService from '../services/clients/clientsService.js'
import * as vehiclesService from '../services/vehicles/vehiclesService.js'
import { matchesClientSearch, matchesVehiclePlate } from '../lib/search.js'

const DEMO_MODE = import.meta.env?.VITE_DEMO_MODE === 'true'

function emptyBusinessData(businessId) {
  return {
    business: { id: businessId, business_id: businessId, active: true },
    clients: [],
    clientCounts: { total: 0, active: 0 },
    vehicles: [],
    services: [],
    employees: [],
    orders: [],
    payments: [],
    manualTransactions: [],
    inventory: [],
    inventoryMovements: [],
    photos: [],
    appointments: [],
    activity: [],
    orderSequence: 1,
  }
}

function requireDemoOperation() {
  if (!DEMO_MODE) throw new Error('Este módulo todavía no tiene integración operativa con Supabase.')
}

export function BusinessDataProvider({ children }) {
  const { user, status } = useAuth()
  const [data, setData] = useState(DEMO_MODE ? service.loadBusinessData : emptyBusinessData(user?.business_id ?? null))
  const [loading, setLoading] = useState(!DEMO_MODE)
  const [error, setError] = useState(null)
  const dataRef = useRef(data)
  const refreshRevisionRef = useRef(0)

  useEffect(() => {
    dataRef.current = data
  }, [data])

  async function refresh() {
    if (!user?.business_id || status !== 'ready') return
    if (DEMO_MODE) {
      const nextData = service.loadBusinessData()
      nextData.clientCounts = {
        total: nextData.clients.length,
        active: nextData.clients.filter((client) => client.active).length,
      }
      dataRef.current = nextData
      setData(nextData)
      setError(null)
      setLoading(false)
      return
    }

    const revision = ++refreshRevisionRef.current
    const businessId = user.business_id
    setLoading(true)
    setError(null)
    try {
      const [allClients, activeClients, vehicles] = await Promise.all([
        clientsService.searchClientsPage(user, businessId, { page: 1, pageSize: 1 }),
        clientsService.searchClientsPage(user, businessId, { active: true, page: 1, pageSize: 1 }),
        vehiclesService.listVehicles(user, businessId),
      ])
      if (revision !== refreshRevisionRef.current) return
      const nextData = emptyBusinessData(businessId)
      nextData.business = { ...nextData.business, name: user.businessName, active: true }
      nextData.clients = allClients.items
      nextData.clientCounts = { total: allClients.totalCount, active: activeClients.totalCount }
      nextData.vehicles = vehicles
      dataRef.current = nextData
      setData(nextData)
    } catch (refreshError) {
      if (revision !== refreshRevisionRef.current) return
      setError(refreshError instanceof Error ? refreshError.message : 'No fue posible cargar los datos del negocio.')
    } finally {
      if (revision === refreshRevisionRef.current) setLoading(false)
    }
  }

  useEffect(() => {
    if (status !== 'ready' || !user?.business_id) {
      return
    }
    const timeoutId = window.setTimeout(() => {
      void refresh()
    }, 0)
    return () => {
      window.clearTimeout(timeoutId)
      refreshRevisionRef.current += 1
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, user?.business_id])

  function run(operation, ...args) {
    requireDemoOperation()
    const currentData = dataRef.current
    if (!isActivePrincipal(currentData, user)) throw new Error('La sesión ya no es válida o la cuenta está inactiva. Inicia sesión nuevamente.')
    const nextData = operation(currentData, ...args)
    dataRef.current = nextData
    setData(nextData)
    return nextData
  }

  async function uploadPhoto(file, details) {
    requireDemoOperation()
    const currentData = dataRef.current
    if (!isActivePrincipal(currentData, user)) throw new Error('La sesión ya no es válida o la cuenta está inactiva. Inicia sesión nuevamente.')
    validatePhotoFile(file)
    const candidate = service.preparePhotoRecord(currentData, { ...details, file }, user)
    let stored = false
    try {
      await storePhotoFile(candidate.storageKey, file)
      stored = true
      const latestData = dataRef.current
      if (!isActivePrincipal(latestData, user)) throw new Error('La sesión dejó de ser válida durante la carga de la fotografía.')
      const photo = service.preparePhotoRecord(latestData, { ...details, file, id: candidate.id }, user)
      const nextData = { ...latestData, photos: [photo, ...(latestData.photos ?? [])] }
      service.persistBusinessData(nextData)
      dataRef.current = nextData
      setData(nextData)
      return photo
    } catch (photoError) {
      if (stored) await removePhotoFile(candidate.storageKey).catch(() => {})
      throw photoError
    }
  }

  function listPhotos(filters) {
    requireDemoOperation()
    return service.listPhotos(dataRef.current, filters, user)
  }

  async function readPhotoFile(id) {
    requireDemoOperation()
    service.getPhoto(dataRef.current, id, user)
    return readStoredPhotoFile(id)
  }

  async function removePhoto(id) {
    requireDemoOperation()
    const currentData = dataRef.current
    if (!isActivePrincipal(currentData, user)) throw new Error('La sesión ya no es válida o la cuenta está inactiva. Inicia sesión nuevamente.')
    const nextData = service.deletePhoto(currentData, id, user)
    service.persistBusinessData(nextData)
    dataRef.current = nextData
    setData(nextData)
    await removePhotoFile(id).catch(() => {})
  }

  function runAndCleanRemovedPhotos(operation, ...args) {
    requireDemoOperation()
    const currentData = dataRef.current
    const photoIds = (currentData.photos ?? []).map((photo) => photo.id)
    const nextData = run(operation, ...args)
    const retainedIds = new Set((nextData.photos ?? []).map((photo) => photo.id))
    photoIds.filter((id) => !retainedIds.has(id)).forEach((id) => removePhotoFile(id).catch(() => {}))
    return nextData
  }

  async function createClient(values, vehicleValues = []) {
    if (DEMO_MODE) return run(service.createClient, values, vehicleValues, user)
    if (!user?.business_id || status !== 'ready') throw new Error('No hay una membresía activa para registrar clientes.')
    const client = await clientsService.createClientWithVehicles(user, user.business_id, values, vehicleValues)
    await refresh()
    return client
  }

  async function listClientsPage(filters = {}) {
    if (DEMO_MODE) {
      const currentData = dataRef.current
      const query = String(filters.query ?? '')
      const active = filters.active ?? null
      const matched = currentData.clients.filter((client) => (
        (matchesClientSearch(client, query) || matchesVehiclePlate(currentData.vehicles, client.id, query))
        && (active === null || client.active === active)
      ))
      const pageSize = filters.pageSize ?? 25
      const page = filters.page ?? 1
      const start = (page - 1) * pageSize
      return { items: matched.slice(start, start + pageSize), totalCount: matched.length }
    }
    if (!user?.business_id || status !== 'ready') throw new Error('No hay una membresía activa para consultar clientes.')
    return clientsService.searchClientsPage(user, user.business_id, filters)
  }

  async function updateClient(id, values) {
    if (DEMO_MODE) return run(service.updateClient, id, values, user)
    if (!user?.business_id || status !== 'ready') throw new Error('No hay una membresía activa para actualizar clientes.')
    const client = await clientsService.updateClient(user, user.business_id, id, values)
    await refresh()
    return client
  }

  async function deleteClient(id) {
    if (DEMO_MODE) return run(service.deleteClient, id, user)
    if (!user?.business_id || status !== 'ready') throw new Error('No hay una membresía activa para eliminar clientes.')
    await clientsService.deleteClient(user, user.business_id, id)
    await refresh()
  }

  async function createVehicle(values) {
    if (DEMO_MODE) return run(service.createVehicle, values, user)
    if (!user?.business_id || status !== 'ready') throw new Error('No hay una membresía activa para registrar vehículos.')
    const vehicle = await vehiclesService.createVehicle(user, user.business_id, values)
    await refresh()
    return vehicle
  }

  async function updateVehicle(id, values) {
    if (DEMO_MODE) return run(service.updateVehicle, id, values, user)
    if (!user?.business_id || status !== 'ready') throw new Error('No hay una membresía activa para actualizar vehículos.')
    const vehicle = await vehiclesService.updateVehicle(user, user.business_id, id, values)
    await refresh()
    return vehicle
  }

  async function deleteVehicle(id) {
    if (DEMO_MODE) return runAndCleanRemovedPhotos(service.deleteVehicle, id, user)
    if (!user?.business_id || status !== 'ready') throw new Error('No hay una membresía activa para eliminar vehículos.')
    await vehiclesService.deleteVehicle(user, user.business_id, id)
    await refresh()
  }

  const value = {
    data: user?.business_id && data.business?.business_id !== user.business_id
      ? emptyBusinessData(user.business_id)
      : data,
    loading,
    error,
    demoMode: DEMO_MODE,
    refresh,
    createClient,
    updateClient,
    deleteClient,
    listClientsPage,
    createVehicle,
    updateVehicle,
    deleteVehicle,
    createAppointment: (values) => run(service.createAppointment, values, user),
    updateAppointment: (id, values) => run(service.updateAppointment, id, values, user),
    cancelAppointment: (id) => run(service.cancelAppointment, id, user),
    transitionAppointment: (id, status) => run(service.transitionAppointment, id, status, user),
    saveService: (values, id) => run(service.saveService, values, id, user),
    saveEmployee: (values, id) => run(service.saveEmployee, values, id, user),
    createOrder: (values) => run(service.createOrder, values, user),
    updateOrder: (id, values) => runAndCleanRemovedPhotos(service.updateOrder, id, values, user),
    deleteOrder: (id) => runAndCleanRemovedPhotos(service.deleteOrder, id, user),
    transitionOrder: (id, status) => run(service.transitionOrder, id, status, user),
    declarePaymentMethod: (orderId, method) => run(service.declarePaymentMethod, orderId, method, user),
    confirmPayment: (orderId) => run(service.confirmPayment, orderId, user),
    createManualCashMovement: (values) => run(service.createManualCashMovement, values, user),
    saveInventoryItem: (values, id) => run(service.saveInventoryItem, values, id, user),
    registerInventoryEntry: (values) => run(service.registerInventoryEntry, values, user),
    uploadPhoto,
    listPhotos,
    readPhotoFile,
    deletePhoto: removePhoto,
    updateBusiness: (values) => run(service.updateBusiness, values, user),
    resetDemoData: () => {
      requireDemoOperation()
      if (!isActivePrincipal(data, user) || user.role !== 'admin') throw new Error('Esta acción requiere una sesión activa de administrador.')
      ;(dataRef.current.photos ?? []).forEach((photo) => removePhotoFile(photo.id).catch(() => {}))
      const nextData = service.resetBusinessData()
      dataRef.current = nextData
      setData(nextData)
    },
  }

  return <BusinessDataContext.Provider value={value}>{children}</BusinessDataContext.Provider>
}
