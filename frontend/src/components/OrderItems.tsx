import { money } from '../lib/format'
import type { Order } from '../lib/types'

export function OrderItems({ order }: { order: Order }) {
  return (
    <ul className="divide-y divide-line">
      {order.items.map((item) => (
        <li key={item.productId} className="flex items-center gap-4 py-3">
          <img src={item.imageUrl} alt="" width={56} height={56} className="h-14 w-14 rounded-[10px] object-cover" />
          <div className="min-w-0 flex-1">
            <p className="leading-snug font-semibold">{item.productName}</p>
            <p className="tnum text-sm text-muted">
              {item.quantity} × {money(item.unitPrice)}
            </p>
          </div>
          <p className="tnum font-semibold">{money(item.lineTotal)}</p>
        </li>
      ))}
    </ul>
  )
}
