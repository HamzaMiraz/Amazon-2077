import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { type ApiError, getCheckoutStatus, placeOrder } from '../lib/api'
import { type CheckoutDeps, type CheckoutOutcome, settleUnresolved, submitOrder } from '../lib/checkout'
import { getIntent } from '../lib/checkoutIntent'
import type { CartLine, Order, OrderRequest } from '../lib/types'
import { cartStore } from './cart'
import { lab } from './lab'
import { useShop } from './shop'

export type CheckoutState =
  | { phase: 'IDLE' }
  | { phase: 'SUBMITTING'; recovering: boolean }
  | { phase: 'SUCCEEDED' }
  | { phase: 'FAILED'; reason: 'rejected'; error: ApiError }
  | { phase: 'FAILED'; reason: 'unknown' }

interface Checkout {
  state: CheckoutState
  submit(order: OrderRequest, key: string): void
  /** Asks the server what became of an attempt that never got an answer. */
  recover(): void
  dismissError(): void
}

const CheckoutContext = createContext<Checkout | null>(null)

const deps: CheckoutDeps = {
  placeOrder(order, key, attempt) {
    const { slowNetwork, dropNextResponse } = lab.get()
    if (dropNextResponse) lab.set({ dropNextResponse: false })
    return placeOrder(order, key, {
      source: attempt === 1 ? 'Checkout' : 'Checkout, automatic retry',
      delayMs: slowNetwork ? 3000 : undefined,
      dropResponse: dropNextResponse,
    })
  },
  getStatus: getCheckoutStatus,
  wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
}

const sameItems = (cart: CartLine[], order: Order) =>
  cart.length === order.items.length &&
  order.items.every((i) => cart.some((l) => l.productId === i.productId && l.quantity === i.quantity))

export function CheckoutProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const { refresh } = useShop()
  const [state, setState] = useState<CheckoutState>({ phase: 'IDLE' })

  // React state only disables the button on the next render. A second click can arrive before that, so this
  // ref is checked and set synchronously. It sits above the router: leaving the page does not reset it.
  const locked = useRef(false)

  const run = useCallback(
    async (recovering: boolean, action: () => Promise<CheckoutOutcome>) => {
      if (locked.current) return
      locked.current = true
      setState({ phase: 'SUBMITTING', recovering })
      try {
        const outcome = await action()
        if (outcome.kind === 'ordered') {
          // If the cart changed since an earlier attempt, it is a different purchase, so leave it alone.
          const cartKept = outcome.earlier && !sameItems(cartStore.get(), outcome.order)
          if (!cartKept) cartStore.set([])
          setState({ phase: 'SUCCEEDED' })
          navigate(`/order-confirmed/${outcome.order.orderId}`, {
            state: { recovered: outcome.earlier || outcome.order.isIdempotentReplay, cartKept },
          })
        } else if (outcome.kind === 'rejected') {
          setState({ phase: 'FAILED', reason: 'rejected', error: outcome.error })
        } else if (outcome.kind === 'unknown') {
          setState({ phase: 'FAILED', reason: 'unknown' })
        } else {
          setState({ phase: 'IDLE' })
        }
      } catch (error) {
        console.error(error)
        setState({ phase: 'FAILED', reason: 'unknown' })
      } finally {
        locked.current = false
        void refresh()
      }
    },
    [navigate, refresh],
  )

  const submit = useCallback((order: OrderRequest, key: string) => void run(false, () => submitOrder(order, key, deps)), [run])
  const recover = useCallback(() => void run(true, () => settleUnresolved(deps)), [run])
  const dismissError = useCallback(() => {
    if (!locked.current) setState({ phase: 'IDLE' })
  }, [])

  // After a refresh or a reopened tab, finish what was left hanging.
  useEffect(() => {
    if (getIntent()?.unresolved) recover()
  }, [recover])

  const value = useMemo(() => ({ state, submit, recover, dismissError }), [state, submit, recover, dismissError])
  return <CheckoutContext value={value}>{children}</CheckoutContext>
}

export function useCheckout() {
  const checkout = useContext(CheckoutContext)
  if (!checkout) throw new Error('useCheckout needs CheckoutProvider')
  return checkout
}
