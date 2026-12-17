import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, NetworkError } from './api'
import { type CheckoutDeps, settleUnresolved, submitOrder } from './checkout'
import { getIntent, intentFor } from './checkoutIntent'
import type { Order, OrderRequest } from './types'

const request = (quantity = 1): OrderRequest => ({
  items: [{ productId: 1, quantity }, { productId: 2, quantity: 1 }],
  shippingAddress: { fullName: 'Test', phone: '01712345678', addressLine: 'Road 5', city: 'Dhaka', notes: '' },
  paymentMethod: 'CashOnDelivery',
})
const order = { orderId: 'o1', orderNumber: 'BB-1' } as Order

function deps() {
  return {
    placeOrder: vi.fn<CheckoutDeps['placeOrder']>().mockResolvedValue(order),
    getStatus: vi.fn<CheckoutDeps['getStatus']>().mockResolvedValue({ status: 'NOT_FOUND', order: null }),
    wait: vi.fn<CheckoutDeps['wait']>().mockResolvedValue(undefined),
  }
}
const submit = (r: OrderRequest, d: ReturnType<typeof deps>) => submitOrder(r, intentFor(r).key, d)
const keysSent = (d: ReturnType<typeof deps>) => d.placeOrder.mock.calls.map((call) => call[1])

beforeEach(() => localStorage.clear())

describe('idempotency key', () => {
  it('stays the same for the same order, whatever order the items are in', () => {
    const first = intentFor(request()).key
    expect(intentFor({ ...request(), items: [...request().items].reverse() }).key).toBe(first)
  })

  it('changes when the cart or the address changes', () => {
    const first = intentFor(request()).key
    const second = intentFor(request(2)).key
    const moved = request(2)
    moved.shippingAddress.city = 'Sylhet'
    expect(new Set([first, second, intentFor(moved).key]).size).toBe(3)
  })

  it('is fresh after a successful order, so the same items can be bought again', async () => {
    const d = deps()
    await submit(request(), d)
    await submit(request(), d)
    const [a, b] = keysSent(d)
    expect(a).not.toBe(b)
  })
})

describe('submitOrder', () => {
  it('retries with the same key when the response is lost', async () => {
    const d = deps()
    d.placeOrder.mockRejectedValueOnce(new NetworkError()).mockRejectedValueOnce(new ApiError(500, {}))
    expect(await submit(request(), d)).toMatchObject({ kind: 'ordered' })
    expect(keysSent(d)).toHaveLength(3)
    expect(new Set(keysSent(d)).size).toBe(1)
    expect(getIntent()).toBeNull()
  })

  it('keeps the key when it gives up, and reuses it on the next try', async () => {
    const d = deps()
    d.placeOrder.mockRejectedValue(new NetworkError())
    expect(await submit(request(), d)).toEqual({ kind: 'unknown' })
    expect(getIntent()?.unresolved).toBe(true)
    d.placeOrder.mockResolvedValue(order)
    await submit(request(), d)
    expect(new Set(keysSent(d)).size).toBe(1)
  })

  it('waits while another request with the same key is being processed', async () => {
    const d = deps()
    d.placeOrder.mockRejectedValueOnce(new ApiError(409, { code: 'ORDER_IN_PROGRESS' }))
    expect(await submit(request(), d)).toMatchObject({ kind: 'ordered' })
  })

  it('reports out of stock without retrying', async () => {
    const d = deps()
    d.placeOrder.mockRejectedValue(new ApiError(409, { code: 'INSUFFICIENT_STOCK' }))
    expect(await submit(request(), d)).toMatchObject({ kind: 'rejected' })
    expect(d.placeOrder).toHaveBeenCalledTimes(1)
    expect(getIntent()?.unresolved).toBe(false)
  })

  it('does not send a changed cart if the earlier attempt turns out to have succeeded', async () => {
    const d = deps()
    d.placeOrder.mockRejectedValue(new NetworkError())
    await submit(request(), d)
    d.placeOrder.mockClear()
    d.getStatus.mockResolvedValue({ status: 'COMPLETED', order })
    expect(await submit(request(5), d)).toEqual({ kind: 'ordered', order, earlier: true })
    expect(d.placeOrder).not.toHaveBeenCalled()
  })
})

describe('two tabs', () => {
  it('a tab clicked just after the other one finished sends the same key again', async () => {
    const d = deps()
    const shownInBothTabs = intentFor(request()).key
    await submitOrder(request(), shownInBothTabs, d)
    await submitOrder(request(), shownInBothTabs, d)
    expect(new Set(keysSent(d)).size).toBe(1)
  })

  it('showing a changed cart does not forget an attempt whose result is unknown', async () => {
    const d = deps()
    d.placeOrder.mockRejectedValue(new NetworkError())
    await submit(request(), d)
    const pending = getIntent()
    intentFor(request(3))
    expect(getIntent()).toEqual(pending)
  })
})

describe('settleUnresolved', () => {
  it('does nothing when there is nothing to settle', async () => {
    const d = deps()
    expect(await settleUnresolved(d)).toEqual({ kind: 'none' })
    expect(d.getStatus).not.toHaveBeenCalled()
  })

  it('follows an order that is still being processed after a page refresh', async () => {
    const d = deps()
    d.placeOrder.mockRejectedValue(new NetworkError())
    await submit(request(), d)
    d.getStatus.mockResolvedValueOnce({ status: 'PROCESSING', order: null }).mockResolvedValueOnce({ status: 'COMPLETED', order })
    expect(await settleUnresolved(d)).toEqual({ kind: 'ordered', order, earlier: true })
    expect(getIntent()).toBeNull()
  })
})
