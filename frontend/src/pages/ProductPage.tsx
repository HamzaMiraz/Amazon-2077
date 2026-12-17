import { Check } from 'lucide-react'
import { useEffect } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { LoadState } from '../components/LoadState'
import { Price, Stock } from '../components/Price'
import { AddToCart } from '../components/ProductCard'
import { Shelf } from '../components/Shelf'
import { departmentUrl } from '../lib/catalog'
import { money, moneyInWords, plural } from '../lib/format'
import { setQuantity, useCart } from '../state/cart'
import { rememberViewed, useRecentlyViewed } from '../state/recentlyViewed'
import { useShop } from '../state/shop'

export function ProductPage() {
  const id = Number(useParams().id)
  const { products, status, deliveryFeeFor, config } = useShop()
  const { quantityOf } = useCart()
  const navigate = useNavigate()
  const recent = useRecentlyViewed(id)
  const product = products.find((p) => p.id === id)
  const found = product !== undefined

  useEffect(() => {
    if (found) rememberViewed(id)
  }, [found, id])

  if (status !== 'ready') {
    return (
      <div className="mx-auto max-w-[1480px] px-4 sm:px-6">
        <LoadState />
      </div>
    )
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-[1480px] px-4 py-16 sm:px-6">
        <h1 className="display text-4xl">We don’t sell that (yet)</h1>
        <p className="mt-3 text-muted">This product doesn’t exist. Nearly everything else does.</p>
        <Link to="/s" className="btn btn-primary mt-6">
          See all products
        </Link>
      </div>
    )
  }

  const inCart = quantityOf(product.id)
  const inWords = moneyInWords(product.price)
  const deliveryFee = deliveryFeeFor(product.price * Math.max(inCart, 1))
  const related = products.filter((p) => p.category === product.category && p.id !== product.id)

  const buyNow = () => {
    if (inCart === 0) setQuantity(product.id, 1)
    navigate('/checkout')
  }

  return (
    <div className="mx-auto max-w-[1480px] space-y-4 px-4 pt-4 pb-14 sm:px-6">
      <nav aria-label="Breadcrumb" className="text-sm">
        <Link to={departmentUrl(product.category)} className="link">
          {product.category}
        </Link>
        <span className="text-muted"> / {product.name}</span>
      </nav>

      <div className="grid gap-x-8 gap-y-6 rounded-card bg-white p-4 sm:p-6 md:grid-cols-2 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_300px]">
        <img src={product.imageUrl} alt={product.name} width={800} height={800} className="aspect-square w-full rounded-[7px] object-cover xl:max-h-[600px]" />

        <div>
          <h1 className="display text-3xl sm:text-4xl">{product.name}</h1>
          {product.unitsSold > 0 && <p className="mt-2 text-muted">{plural(product.unitsSold, 'unit')} sold</p>}
          <div className="mt-4 border-y border-line py-4">
            <Price product={product} large />
            {inWords && <p className="mt-1 text-muted">That’s {inWords}.</p>}
          </div>
          <p className="mt-4 max-w-[58ch] text-lg leading-relaxed">{product.description}</p>
          <ul className="mt-5 space-y-2">
            {product.highlights.map((h) => (
              <li key={h} className="flex gap-2.5">
                <Check size={20} className="mt-0.5 shrink-0 text-good" aria-hidden />
                {h}
              </li>
            ))}
          </ul>
        </div>

        <section aria-label="Buy" className="self-start rounded-card border border-line p-5 md:col-span-2 xl:col-span-1">
          <p className="tnum text-2xl font-bold">{money(product.price)}</p>
          <p className="mt-1">
            {deliveryFee === 0 ? (
              <span className="font-medium text-good">Free delivery</span>
            ) : (
              <>
                Delivery {money(deliveryFee)}
                {config && <span className="block text-sm text-muted">Free over {money(config.freeDeliveryThreshold)}</span>}
              </>
            )}
          </p>
          <p className="mt-3" data-testid="stock">
            <Stock quantity={product.stockQuantity} />
          </p>
          <div className="mt-4 space-y-2.5">
            <AddToCart product={product} />
            <button type="button" className="btn btn-dark w-full" disabled={product.stockQuantity === 0} onClick={buyNow}>
              Buy Now
            </button>
          </div>
        </section>
      </div>

      <Shelf title={`More in ${product.category}`} products={related} moreUrl={departmentUrl(product.category)} />
      <Shelf title="You looked at" products={recent} />
    </div>
  )
}
