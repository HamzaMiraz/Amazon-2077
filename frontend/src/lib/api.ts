import type { CheckoutStatus, Order, OrderRequest, Product, StoreConfig } from './types'
import { visitorId } from './visitor'

const BASE = (import.meta.env.VITE_API_URL ?? 'http://localhost:5080').replace(/\/+$/, '')
const ORDER_TIMEOUT_MS = 20_000

export interface Shortage {
  productId: number
  productName: string
  requested: number
  available: number
}

export interface Problem {
  code?: string
  detail?: string
  title?: string
  shortages?: Shortage[]
  errors?: Record<string, string[]>
}

/** The server answered, and the answer was an error. */
export class ApiError extends Error {
  readonly status: number
  readonly problem: Problem

  constructor(status: number, problem: Problem) {
    super(problem.detail ?? problem.title ?? `The server answered with status ${status}.`)
    this.status = status
    this.problem = problem
  }
}

/** No usable answer arrived, so the request may or may not have been carried out. */
export class NetworkError extends Error {}

export interface LogEntry {
  id: number
  time: Date
  status: number | null
  label: string
  key: string | null
  source: string
  ms: number
}

type LogListener = (entry: LogEntry) => void
const logListeners = new Set<LogListener>()
let logId = 0

export function onOrderRequest(listener: LogListener) {
  logListeners.add(listener)
  return () => void logListeners.delete(listener)
}

async function send<T>(path: string, init?: RequestInit): Promise<{ status: number; body: T }> {
  let response: Response
  let text: string
  try {
    response = await fetch(BASE + path, { ...init, headers: { ...init?.headers, 'X-User-Id': visitorId() } })
    text = await response.text()
  } catch {
    throw new NetworkError('We could not reach the shop. Check your connection.')
  }

  let body: unknown = {}
  try {
    if (text) body = JSON.parse(text)
  } catch {
    if (response.ok) throw new NetworkError('The answer from the shop was incomplete.')
  }
  if (!response.ok) throw new ApiError(response.status, body as Problem)
  return { status: response.status, body: body as T }
}

export const getProducts = async () => (await send<Product[]>('/api/products')).body
export const getStoreConfig = async () => (await send<StoreConfig>('/api/store/config')).body
export const getOrders = async () => (await send<Order[]>('/api/orders')).body
export const getOrder = async (id: string) => (await send<Order>(`/api/orders/${encodeURIComponent(id)}`)).body
export const getCheckoutStatus = async (key: string) =>
  (await send<CheckoutStatus>(`/api/orders/checkout-status/${encodeURIComponent(key)}`)).body
export const restock = async () => void (await send('/api/lab/restock', { method: 'POST' }))

export interface PlaceOrderOptions {
  source: string
  delayMs?: number
  dropResponse?: boolean
}

export async function placeOrder(order: OrderRequest, key: string | null, options: PlaceOrderOptions): Promise<Order> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (key) headers['Idempotency-Key'] = key
  if (options.delayMs) headers['X-Lab-Delay-Ms'] = String(options.delayMs)
  if (options.dropResponse) headers['X-Lab-Drop-Response'] = 'true'

  const started = performance.now()
  const log = (status: number | null, label: string) => {
    const entry = { id: ++logId, time: new Date(), status, label, key, source: options.source, ms: Math.round(performance.now() - started) }
    logListeners.forEach((listener) => listener(entry))
  }

  try {
    const { status, body } = await send<Order>('/api/orders', {
      method: 'POST',
      headers,
      body: JSON.stringify(order),
      signal: AbortSignal.timeout(ORDER_TIMEOUT_MS),
    })
    log(status, body.isIdempotentReplay ? `Idempotent Replay, ${body.orderNumber}` : `Created, ${body.orderNumber}`)
    return body
  } catch (error) {
    if (error instanceof ApiError) log(error.status, `${statusName(error.status)}: ${error.message}`)
    else log(null, 'Connection lost before the answer arrived')
    throw error
  }
}

function statusName(status: number) {
  return { 400: 'Bad Request', 409: 'Conflict', 422: 'Unprocessable Entity' }[status] ?? 'Error'
}
