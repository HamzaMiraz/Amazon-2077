import { createPersistentStore } from './persistentStore'

/**
 * Stands in for a login: a random id this browser keeps, so visitors only see their own orders.
 * On your own computer everyone is the same demo customer.
 */
const visitorStore = createPersistentStore<string>('amazon2077.visitor', import.meta.env.DEV ? 'demo-customer' : crypto.randomUUID())

// Written down straight away, so a second tab or a refresh is the same visitor.
visitorStore.set((id) => id)

export const visitorId = () => visitorStore.get()
