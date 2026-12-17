import { money } from '../lib/format'
import { type DetailedLine, setQuantity } from '../state/cart'
import { QuantityStepper } from './QuantityStepper'

export function CartLines({ lines, locked }: { lines: DetailedLine[]; locked?: boolean }) {
  return (
    <ul className="divide-y divide-line">
      {lines.map(({ product, quantity, lineTotal, max }) => (
        <li key={product.id} className="grid grid-cols-[72px_1fr] gap-4 py-4">
          <img src={product.imageUrl} alt="" width={72} height={72} className="h-[72px] w-[72px] rounded-[10px] object-cover" />
          <div className="min-w-0">
            <div className="flex flex-wrap justify-between gap-x-3">
              <p className="leading-snug font-semibold">{product.name}</p>
              <p className="tnum ml-auto font-semibold">{money(lineTotal)}</p>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <span className="tnum text-sm text-muted">{money(product.price)} each</span>
              {locked ? (
                <span className="tnum text-sm">Qty {quantity}</span>
              ) : (
                <QuantityStepper productId={product.id} name={product.name} quantity={quantity} max={max} />
              )}
            </div>
            {quantity > max && !locked && (
              <p className="mt-2 text-sm font-medium text-chili">
                {max === 0 ? 'Sold out. ' : `Only ${max} available. `}
                <button type="button" className="underline underline-offset-2" onClick={() => setQuantity(product.id, max)}>
                  {max === 0 ? 'Remove it' : `Change to ${max}`}
                </button>
              </p>
            )}
          </div>
        </li>
      ))}
    </ul>
  )
}

export function Totals({ subtotal, deliveryFee, total }: { subtotal: number; deliveryFee: number; total: number }) {
  return (
    <dl className="tnum grid grid-cols-[1fr_auto] gap-y-1.5">
      <dt className="text-muted">Subtotal</dt>
      <dd className="text-right">{money(subtotal)}</dd>
      <dt className="text-muted">Delivery</dt>
      <dd className="text-right">{deliveryFee === 0 ? 'Free' : money(deliveryFee)}</dd>
      <dt className="pt-1.5 text-lg font-bold">Total</dt>
      <dd className="pt-1.5 text-right text-lg font-bold" data-testid="total">
        {money(total)}
      </dd>
    </dl>
  )
}
