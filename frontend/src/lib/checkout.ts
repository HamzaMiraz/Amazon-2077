import { ApiError, NetworkError } from './api'
import * as intents from './checkoutIntent'
import type { CheckoutStatus, Order, OrderRequest } from './types'

export interface CheckoutDeps {
  placeOrder(order: OrderRequest, key: string, attempt: number): Promise<Order>
  getStatus(key: string): Promise<CheckoutStatus>
  wait(ms: number): Promise<void>
}

export type CheckoutOutcome =
  | { kind: 'ordered'; order: Order; /** An earlier attempt had already gone through. */ earlier: boolean }
  | { kind: 'rejected'; error: ApiError }
  /** We do not know yet. The key is kept, so checking or retrying later is safe. */
  | { kind: 'unknown' }
  /** There is certainly no order, and nothing was sent. */
  | { kind: 'none' }

const MAX_NETWORK_FAILURES = 3
const MAX_IN_PROGRESS_POLLS = 40

/** Places the order, retrying with the same key until the result is certain or we run out of patience. */
export async function submitOrder(order: OrderRequest, key: string, deps: CheckoutDeps): Promise<CheckoutOutcome> {
  // The customer changed the cart after an attempt whose result never arrived. Settle that one first:
  // sending the new cart straight away (with a new key) could leave them with two orders.
  const previous = intents.getIntent()
  if (previous?.unresolved && previous.key !== key) {
    const settled = await settleUnresolved(deps)
    if (settled.kind !== 'none') return settled
  }

  intents.beginAttempt(order, key)

  let failures = 0
  for (let attempt = 1; attempt <= MAX_IN_PROGRESS_POLLS; attempt++) {
    try {
      const placed = await deps.placeOrder(order, key, attempt)
      intents.clearIntent(key)
      return { kind: 'ordered', order: placed, earlier: false }
    } catch (error) {
      if (error instanceof ApiError && error.status < 500) {
        if (error.problem.code === 'ORDER_IN_PROGRESS') {
          await deps.wait(1000)
          continue
        }
        // A clear "no": nothing was created and the server has freed the key.
        if (error.status === 422) intents.replaceKey(order)
        else intents.setUnresolved(key, false)
        return { kind: 'rejected', error }
      }
      if (!(error instanceof NetworkError || error instanceof ApiError)) throw error
      if (++failures >= MAX_NETWORK_FAILURES) return { kind: 'unknown' }
      await deps.wait(1000 * failures)
    }
  }
  return { kind: 'unknown' }
}

/** Finds out what happened to an attempt that never got an answer (lost connection, page refresh, closed tab). */
export async function settleUnresolved(deps: Pick<CheckoutDeps, 'getStatus' | 'wait'>): Promise<CheckoutOutcome> {
  const intent = intents.getIntent()
  if (!intent?.unresolved) return { kind: 'none' }

  for (let i = 0; i < MAX_IN_PROGRESS_POLLS; i++) {
    let result: CheckoutStatus
    try {
      result = await deps.getStatus(intent.key)
    } catch {
      return { kind: 'unknown' }
    }
    if (result.status === 'COMPLETED' && result.order) {
      intents.clearIntent(intent.key)
      return { kind: 'ordered', order: result.order, earlier: true }
    }
    if (result.status === 'NOT_FOUND') {
      intents.setUnresolved(intent.key, false)
      return { kind: 'none' }
    }
    await deps.wait(1000)
  }
  return { kind: 'unknown' }
}
