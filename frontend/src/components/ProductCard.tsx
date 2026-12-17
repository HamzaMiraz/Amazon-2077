import { Link } from 'react-router'
import type { Product } from '../lib/types'
import { setQuantity, useCart } from '../state/cart'
import { useShop } from '../state/shop'
import { Price, Stock } from './Price'
import { QuantityStepper } from './QuantityStepper'

export function ProductCard({ product }: { product: Product }) {
  const soldOut = product.stockQuantity === 0

  return (
    <article className="flex h-full flex-col rounded-card bg-white p-3" data-testid={`product-${product.id}`}>
      <Link to={`/product/${product.id}`} className="group block">
        <span className="relative block overflow-hidden rounded-[7px] bg-mist">
          <img
            src={product.imageUrl}
            alt=""
            width={800}
            height={800}
            loading="lazy"
            className={`aspect-square w-full object-cover ${soldOut ? 'opacity-45 grayscale' : ''}`}
          />
        </span>
        <span className="mt-3 line-clamp-2 leading-snug font-semibold group-hover:text-brand group-hover:underline group-hover:underline-offset-3">
          {product.name}
        </span>
      </Link>
      <div className="mt-auto pt-2">
        <Price product={product} />
        <p className="mt-0.5" data-testid="stock">
          <Stock quantity={product.stockQuantity} />
        </p>
        <div className="mt-3">
          <AddToCart product={product} />
        </div>
      </div>
    </article>
  )
}

export function AddToCart({ product }: { product: Product }) {
  const { quantityOf } = useCart()
  const { config } = useShop()
  const quantity = quantityOf(product.id)
  const soldOut = product.stockQuantity === 0

  if (quantity > 0) {
    return (
      <QuantityStepper
        productId={product.id}
        name={product.name}
        quantity={quantity}
        max={Math.min(product.stockQuantity, config?.maxQuantityPerItem ?? 10)}
        wide
      />
    )
  }
  return (
    <button
      type="button"
      className="btn btn-primary w-full"
      disabled={soldOut}
      onClick={() => setQuantity(product.id, 1)}
      aria-label={soldOut ? `${product.name} is sold out` : `Add to Cart: ${product.name}`}
    >
      {soldOut ? 'Sold out' : 'Add to Cart'}
    </button>
  )
}
