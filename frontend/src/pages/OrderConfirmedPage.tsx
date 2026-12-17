import { Check } from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { Totals } from '../components/CartLines'
import { Notice } from '../components/Notice'
import { OrderItems } from '../components/OrderItems'
import { ApiError, getOrder } from '../lib/api'
import { dateTime, paymentLabel } from '../lib/format'
import type { Order } from '../lib/types'

export function OrderConfirmedPage() {
  const { orderId = '' } = useParams()
  const flags = useLocation().state as { recovered?: boolean; cartKept?: boolean } | null
  const [order, setOrder] = useState<Order | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let current = true
    setOrder(null)
    setError(null)
    getOrder(orderId).then(
      (loaded) => current && setOrder(loaded),
      (e) =>
        current &&
        setError(
          e instanceof ApiError && e.status === 404
            ? 'We couldn’t find this order'
            : 'We couldn’t load this receipt. Try again in a moment.',
        ),
    )
    return () => {
      current = false
    }
  }, [orderId])

  if (error) {
    return (
      <div className="py-16">
        <h1 className="display text-4xl">{error}</h1>
        <Link to="/orders" className="btn btn-primary mt-6">
          Go to My Orders
        </Link>
      </div>
    )
  }
  if (!order) return <p className="py-16 text-muted">Loading your receipt…</p>

  const address = order.shippingAddress
  return (
    <div className="mx-auto my-8 max-w-2xl rounded-card bg-white p-6 sm:p-8" data-testid="receipt">
      <div className="flex items-center gap-4">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-good text-white">
          <Check size={30} strokeWidth={3} aria-hidden />
        </span>
        <h1 className="display text-4xl">Order confirmed</h1>
      </div>

      {flags?.recovered && (
        <div className="mt-6">
          <Notice tone="good" title="This order had already gone through">
            You have one order, not two.
            {flags.cartKept && ' Your cart has changed since then, so we kept it. Check it before ordering again.'}
          </Notice>
        </div>
      )}

      <dl className="mt-8 grid gap-x-8 gap-y-5 sm:grid-cols-2">
        <Detail label="Order number">
          <span className="tnum text-lg font-bold" data-testid="order-number">
            {order.orderNumber}
          </span>
        </Detail>
        <Detail label="Placed">{dateTime(order.createdAt)}</Detail>
        <Detail label="Delivering to">
          {address.fullName}, {address.phone}
          <br />
          {address.addressLine}, {address.city}
        </Detail>
        <Detail label="Payment">{paymentLabel[order.paymentMethod]}</Detail>
        <div className="sm:col-span-2">
          <Detail label="Order ID">
            <span className="tnum break-all" data-testid="order-id">
              {order.orderId}
            </span>
          </Detail>
        </div>
      </dl>

      <div className="mt-8 rounded-card border border-line p-5">
        <OrderItems order={order} />
        <div className="border-t border-line pt-4">
          <Totals {...order} />
        </div>
      </div>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/" className="btn btn-primary">
          Continue shopping
        </Link>
        <Link to="/orders" className="btn btn-quiet">
          See My Orders
        </Link>
      </div>
    </div>
  )
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-0.5 leading-snug">{children}</dd>
    </div>
  )
}
