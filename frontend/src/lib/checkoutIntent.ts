import { useEffect, useRef } from 'react'
import { createPersistentStore, useStore } from './persistentStore'
import type { OrderRequest } from './types'

/**
 * One checkout intent = one Idempotency-Key = at most one order.
 *
 * The key is tied to a fingerprint of the exact order. Retrying, refreshing or opening a second tab with the
 * same order reuses the key; changing the cart, address or payment method gives a new one.
 *
 * It lives in localStorage rather than sessionStorage on purpose: if the connection drops, the customer closes
 * the tab and comes back later, sessionStorage would be empty, a new key would be made and they would pay twice.
 */
export interface CheckoutIntent {
  key: string
  fingerprint: string
  /** True from the moment a request is sent until we know for certain whether the order exists. */
  unresolved: boolean
}

const store = createPersistentStore<CheckoutIntent | null>('amazon2077.checkout-intent', null)

export function fingerprintOf(order: OrderRequest): string {
  const a = order.shippingAddress
  return JSON.stringify([
    [...order.items].sort((x, y) => x.productId - y.productId).map((i) => [i.productId, i.quantity]),
    [a.fullName, a.phone, a.addressLine, a.city, a.notes].map((v) => v.trim()),
    order.paymentMethod,
  ])
}

export const getIntent = () => store.get()

/** Returns the current intent if it is for this exact order, otherwise starts a new one. */
export function intentFor(order: OrderRequest): CheckoutIntent {
  const fingerprint = fingerprintOf(order)
  const current = store.get()
  if (current?.fingerprint === fingerprint) return current
  const next = { key: newKey(), fingerprint, unresolved: false }
  // Never overwrite an attempt whose result is still unknown: its key is the only way to find that order.
  if (!current?.unresolved) store.set(next)
  return next
}

/** Records, before anything is sent, that this key is now in use. */
export function beginAttempt(order: OrderRequest, key: string) {
  store.set({ key, fingerprint: fingerprintOf(order), unresolved: true })
}

/** Gives the same order a new key, after the server refused the old one. */
export function replaceKey(order: OrderRequest) {
  store.set({ key: newKey(), fingerprint: fingerprintOf(order), unresolved: false })
}

/** Changes the intent only if it is still the one we were working on (another tab may have moved on). */
export function setUnresolved(key: string, unresolved: boolean) {
  const current = store.get()
  if (current?.key === key) store.set({ ...current, unresolved })
}

export function clearIntent(key: string) {
  if (store.get()?.key === key) store.set(null)
}

/**
 * Holds the key for the order shown on the checkout page, from the moment it is shown rather than from the click.
 * Two tabs showing the same order therefore share a key before either is clicked, and a tab that is clicked just
 * after the other one finished still sends the old key and gets the existing order back.
 */
export function useCheckoutKey(order: OrderRequest) {
  const stored = useStore(store)
  const held = useRef<CheckoutIntent | null>(null)
  const fingerprint = fingerprintOf(order)

  useEffect(() => {
    if (order.items.length === 0) held.current = null
    else if (stored?.fingerprint === fingerprint) held.current = stored
    else if (held.current?.fingerprint !== fingerprint) held.current = intentFor(order)
  })

  return () => (held.current?.fingerprint === fingerprint ? held.current : intentFor(order)).key
}

export function newKey(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  // randomUUID only exists on https and localhost; this covers opening the shop from a phone on the same wifi.
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6]! & 0x0f) | 0x40
  b[8] = (b[8]! & 0x3f) | 0x80
  const hex = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5')
}
