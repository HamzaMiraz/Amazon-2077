import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { OrderItems } from '../components/OrderItems'
import { getOrders } from '../lib/api'
import { dateTime, money, paymentLabel, plural } from '../lib/format'
import type { Order } from '../lib/types'
import { useShop } from '../state/shop'

export function OrdersPage() {
  const { products } = useShop()
  const [orders, setOrders] = useState<Order[] | null>(null)
  const [failed, setFailed] = useState(false)

  const load = useCallback(() => {
    setFailed(false)
    getOrders().then(setOrders, () => setFailed(true))
  }, [])

  // The product list refreshes after every order, including lab tests, so it doubles as the signal to reload.
  useEffect(load, [load, products])

  return (
    <div className="mx-auto max-w-3xl py-8">
      <h1 className="display text-4xl">My Orders</h1>
      {orders && orders.length > 0 && <p className="mt-2 text-muted">{plural(orders.length, 'order')}, newest first</p>}

      {failed && !orders && (
        <div className="mt-8">
          <p>We couldn’t load your orders.</p>
          <button type="button" className="btn btn-primary mt-4" onClick={load}>
            Try again
          </button>
        </div>
      )}
      {!orders && !failed && <p className="mt-8 text-muted">Loading your orders…</p>}
      {orders?.length === 0 && (
        <div className="mt-8 rounded-card bg-white px-6 py-10">
          <p className="text-lg font-semibold">No orders yet</p>
          <p className="mt-1 text-muted">When you place an order, it will show up here.</p>
          <Link to="/" className="btn btn-primary mt-5">
            Start shopping
          </Link>
        </div>
      )}

      <ol className="mt-8 space-y-6">
        {orders?.map((order) => (
          <li key={order.orderId} data-testid="order" className="rounded-card bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
              <div>
                <h2 className="tnum text-lg font-bold">
                  <Link to={`/order-confirmed/${order.orderId}`} className="underline-offset-4 hover:underline">
                    {order.orderNumber}
                  </Link>
                </h2>
                <p className="text-sm text-muted">{dateTime(order.createdAt)}</p>
              </div>
              <span className="rounded-full bg-[#e0f4ea] px-3 py-1 text-sm font-semibold text-[#0a5233]">{order.status}</span>
            </div>
            <div className="mt-2">
              <OrderItems order={order} />
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-t border-line pt-3">
              <p className="text-sm text-muted">
                {paymentLabel[order.paymentMethod]}, {order.deliveryFee === 0 ? 'free delivery' : `delivery ${money(order.deliveryFee)}`}
              </p>
              <p className="tnum text-lg font-bold">{money(order.total)}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
