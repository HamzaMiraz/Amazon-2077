import { discountOf } from '../lib/catalog'
import { money, shortMoney } from '../lib/format'
import type { Product } from '../lib/types'

export function Price({ product, large }: { product: Product; large?: boolean }) {
  const discount = discountOf(product)
  const format = large ? money : shortMoney
  return (
    <p className="tnum flex flex-wrap items-baseline gap-x-2">
      <span className={`font-bold ${large ? 'text-3xl' : 'text-xl'}`}>{format(product.price)}</span>
      {product.listPrice && (
        <span className="text-sm text-muted">
          <span className="sr-only">Normal price </span>
          <s>{format(product.listPrice)}</s>
          <span className="ml-2 font-semibold text-chili">{discount}% off</span>
        </span>
      )}
    </p>
  )
}

export function Stock({ quantity }: { quantity: number }) {
  if (quantity === 0) return <span className="text-sm font-medium text-chili">Sold out</span>
  if (quantity <= 5) return <span className="tnum text-sm font-medium text-chili">Only {quantity} left</span>
  return <span className="tnum text-sm font-medium text-good">{quantity} in stock</span>
}
