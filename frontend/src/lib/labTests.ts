import { ApiError, getOrders, getProducts, placeOrder, type PlaceOrderOptions } from './api'
import { newKey } from './checkoutIntent'
import type { OrderRequest, Product } from './types'

export interface LabResult {
  passed: boolean
  title?: string
  summary: string
}

const orderFor = (product: Product, quantity: number): OrderRequest => ({
  items: [{ productId: product.id, quantity }],
  shippingAddress: { fullName: 'Reliability Lab', phone: '01700000000', addressLine: 'Test order from the lab', city: 'Dhaka', notes: '' },
  paymentMethod: 'CashOnDelivery',
})

async function pickProduct() {
  const best = (await getProducts()).sort((a, b) => b.stockQuantity - a.stockQuantity)[0]
  if (!best || best.stockQuantity < 2) throw new Error('Everything is nearly sold out. Reset the demo stock first.')
  return best
}

async function statusOf(order: OrderRequest, key: string | null, options: PlaceOrderOptions) {
  try {
    return (await placeOrder(order, key, options)).isIdempotentReplay ? 200 : 201
  } catch (error) {
    return error instanceof ApiError ? error.status : 0
  }
}

/** Checks the real outcome in the database: how many orders exist for this key, and how much stock went. */
async function verify(product: Product, key: string) {
  const [orders, products] = await Promise.all([getOrders(), getProducts()])
  const after = products.find((p) => p.id === product.id)?.stockQuantity ?? 0
  return { orders: orders.filter((o) => o.idempotencyKey === key).length, before: product.stockQuantity, after }
}

/** Skips every frontend lock: five requests at the same moment with one key, then a late one. */
export async function duplicateRequests(): Promise<LabResult> {
  const product = await pickProduct()
  const key = newKey()
  const order = orderFor(product, 1)
  const parallel = await Promise.all(
    Array.from({ length: 5 }, (_, i) => statusOf(order, key, { source: `Duplicate test, parallel ${i + 1}`, delayMs: 1000 })),
  )
  const late = await statusOf(order, key, { source: 'Duplicate test, late repeat' })
  const { orders, before, after } = await verify(product, key)
  return {
    passed: parallel.filter((s) => s === 201).length === 1 && late === 200 && orders === 1 && before - after === 1,
    summary: `6 requests created ${orders} order. ${product.name} stock went from ${before} to ${after}.`,
  }
}

export async function tamperedCart(): Promise<LabResult> {
  const product = await pickProduct()
  const key = newKey()
  await statusOf(orderFor(product, 1), key, { source: 'Tamper test, original' })
  const status = await statusOf(orderFor(product, 2), key, { source: 'Tamper test, changed quantity' })
  const { orders, before, after } = await verify(product, key)
  return {
    passed: status === 422 && orders === 1 && before - after === 1,
    summary: `The changed cart was answered with ${status}. ${orders} order exists, stock went from ${before} to ${after}.`,
  }
}

export async function missingKey(): Promise<LabResult> {
  const product = await pickProduct()
  const status = await statusOf(orderFor(product, 1), null, { source: 'Missing key test' })
  return { passed: status === 400, summary: `A request without an Idempotency-Key was answered with ${status}.` }
}
