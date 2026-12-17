import { type FormEvent, type ReactNode, useState } from 'react'
import { Link } from 'react-router'
import { CartLines, Totals } from '../components/CartLines'
import { Notice } from '../components/Notice'
import { useCheckoutKey } from '../lib/checkoutIntent'
import { money } from '../lib/format'
import { useStore } from '../lib/persistentStore'
import type { OrderRequest, PaymentMethod, ShippingAddress } from '../lib/types'
import { useCart } from '../state/cart'
import { useCheckout } from '../state/checkout'
import { detailsStore } from '../state/details'
import { useShop } from '../state/shop'

type Errors = Partial<Record<keyof ShippingAddress, string>>

function validate(a: ShippingAddress): Errors {
  const errors: Errors = {}
  if (a.fullName.trim().length < 2) errors.fullName = 'Enter the name of the person receiving the order.'
  if (!/^(\+?88)?01[3-9](?:[\s-]?\d){8}$/.test(a.phone.trim())) errors.phone = 'Enter a mobile number like 01712345678.'
  if (a.addressLine.trim().length < 5) errors.addressLine = 'Enter the house, road and area.'
  if (a.city.trim().length < 2) errors.city = 'Enter a city.'
  return errors
}

export function CheckoutPage() {
  const cart = useCart()
  const { status } = useShop()
  const { state, submit, dismissError } = useCheckout()
  const { shippingAddress, paymentMethod } = useStore(detailsStore)
  const [showErrors, setShowErrors] = useState(false)

  const order: OrderRequest = {
    items: cart.lines.map((l) => ({ productId: l.product.id, quantity: l.quantity })),
    shippingAddress,
    paymentMethod,
  }
  const getKey = useCheckoutKey(order)

  const submitting = state.phase === 'SUBMITTING'
  const errors = showErrors ? validate(shippingAddress) : {}

  const setField = (name: keyof ShippingAddress, value: string) => {
    if (state.phase === 'FAILED' && state.reason === 'rejected') dismissError()
    detailsStore.set((d) => ({ ...d, shippingAddress: { ...d.shippingAddress, [name]: value } }))
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    const firstError = Object.keys(validate(shippingAddress))[0]
    if (firstError) {
      setShowErrors(true)
      document.getElementById(firstError)?.focus()
      return
    }
    submit(order, getKey())
  }

  if (status === 'loading') return <p className="py-16 text-muted">Loading your cart…</p>

  if (cart.lines.length === 0) {
    return (
      <div className="py-10">
        <CheckoutNotice />
        <h1 className="display mt-6 text-4xl">Your cart is empty</h1>
        <p className="mt-3 text-muted">Add a product first, then come back to check out.</p>
        <Link to="/" className="btn btn-primary mt-6">
          Browse products
        </Link>
      </div>
    )
  }

  const field = (name: keyof ShippingAddress, label: string, autoComplete: string, extra?: { type?: string; max?: number }) => (
    <div>
      <label htmlFor={name} className="mb-1.5 block font-medium">
        {label}
      </label>
      <input
        id={name}
        className="field"
        type={extra?.type ?? 'text'}
        autoComplete={autoComplete}
        maxLength={extra?.max ?? 100}
        value={shippingAddress[name]}
        onChange={(e) => setField(name, e.target.value)}
        aria-invalid={!!errors[name]}
        aria-describedby={errors[name] ? `${name}-error` : undefined}
      />
      {errors[name] && (
        <p id={`${name}-error`} className="mt-1.5 text-sm font-medium text-chili">
          {errors[name]}
        </p>
      )}
    </div>
  )

  return (
    <form className="py-8" onSubmit={onSubmit} noValidate>
      <h1 className="display text-4xl">Checkout</h1>
      <div className="mt-8 grid gap-5 lg:grid-cols-[1fr_400px]">
        <fieldset disabled={submitting} className="min-w-0 space-y-10 self-start rounded-card bg-white p-5 sm:p-6">
          <section>
            <h2 className="text-xl font-bold">Delivery address</h2>
            <p className="mt-1 text-sm text-muted">This is a demo, so please use made-up details. Nothing is delivered.</p>
            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              {field('fullName', 'Full name', 'name')}
              {field('phone', 'Mobile number', 'tel', { type: 'tel', max: 20 })}
              <div className="sm:col-span-2">{field('addressLine', 'Address', 'street-address', { max: 300 })}</div>
              {field('city', 'City', 'address-level2')}
              {field('notes', 'Note for the rider (optional)', 'off', { max: 500 })}
            </div>
          </section>

          <section>
            <h2 className="text-xl font-bold">Payment</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <PaymentOption value="CashOnDelivery" current={paymentMethod} title="Cash on Delivery">
                Pay the rider when your order arrives.
              </PaymentOption>
              <PaymentOption value="OnlineDemo" current={paymentMethod} title="Card / Mobile Banking Demo">
                For demonstration only. No card details needed, no money taken.
              </PaymentOption>
            </div>
          </section>
        </fieldset>

        <section className="self-start rounded-card bg-white p-5 lg:sticky lg:top-24">
          <h2 className="text-xl font-bold">Your order</h2>
          <CartLines lines={cart.lines} locked={submitting} />
          <div className="border-t border-line pt-4">
            <Totals {...cart} />
          </div>
          <div className="mt-5 empty:hidden">
            <CheckoutNotice />
          </div>
          <button
            type="submit"
            className="btn btn-primary mt-5 min-h-13 w-full text-lg"
            disabled={submitting || cart.hasShortage}
            aria-busy={submitting}
          >
            {submitting ? (
              <>
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden />
                {state.recovering ? 'Checking your order...' : 'Placing Order...'}
              </>
            ) : (
              `Place Order, ${money(cart.total)}`
            )}
          </button>
          <p className="mt-3 text-sm leading-snug text-muted" aria-live="polite">
            {submitting
              ? 'This can take a moment on a slow connection. You can safely refresh this page.'
              : cart.hasShortage
                ? 'Update the quantities marked above to continue.'
                : 'You will only get one order, even if you click twice.'}
          </p>
        </section>
      </div>
    </form>
  )
}

function CheckoutNotice() {
  const { state, recover } = useCheckout()
  if (state.phase !== 'FAILED') return null

  if (state.reason === 'unknown') {
    return (
      <Notice tone="warn" title="We lost the connection while placing your order">
        <p>It may or may not have gone through. Check first; you won’t end up with two orders.</p>
        <button type="button" className="btn mt-3 bg-ink text-white hover:bg-black" onClick={recover}>
          Check my order
        </button>
      </Notice>
    )
  }

  const { problem, message } = state.error
  return (
    <Notice tone="bad" title="Your order was not placed">
      {problem.shortages ? (
        <ul>
          {problem.shortages.map((s) => (
            <li key={s.productId}>
              {s.productName}: you asked for {s.requested}, {s.available === 0 ? 'but it just sold out' : `only ${s.available} left`}.
            </li>
          ))}
        </ul>
      ) : problem.code === 'IDEMPOTENCY_KEY_REUSED' ? (
        <p>
          An earlier version of this order already went through. See{' '}
          <Link to="/orders" className="underline">
            My Orders
          </Link>{' '}
          before ordering again.
        </p>
      ) : (
        <p>{problem.errors ? Object.values(problem.errors).flat().join(' ') : message}</p>
      )}
    </Notice>
  )
}

interface PaymentOptionProps {
  value: PaymentMethod
  current: PaymentMethod
  title: string
  children: ReactNode
}

function PaymentOption({ value, current, title, children }: PaymentOptionProps) {
  const selected = value === current
  return (
    <label
      className={`grid grid-cols-[auto_1fr] gap-3 rounded-card border-2 p-4 ${selected ? 'border-brand bg-[#f3f1ff]' : 'border-line hover:border-[#b3aecb]'}`}
    >
      <input
        type="radio"
        name="paymentMethod"
        className="mt-1 h-4 w-4 accent-brand"
        checked={selected}
        onChange={() => detailsStore.set((d) => ({ ...d, paymentMethod: value }))}
      />
      <span>
        <span className="block font-semibold">{title}</span>
        <span className="block text-sm leading-snug text-muted">{children}</span>
      </span>
    </label>
  )
}
