import { Link } from 'react-router'
import { Hero } from '../components/Hero'
import { LoadState } from '../components/LoadState'
import { Shelf } from '../components/Shelf'
import { departmentUrl, discountOf } from '../lib/catalog'
import { shortMoney } from '../lib/format'
import type { Product } from '../lib/types'
import { useRecentlyViewed } from '../state/recentlyViewed'
import { useShop } from '../state/shop'

export function HomePage() {
  const { products, status } = useShop()
  const recent = useRecentlyViewed()
  const department = (name: string) => products.filter((p) => p.category === name)
  const inDepartments = (...names: string[]) => products.filter((p) => names.includes(p.category))

  const deals = products.filter((p) => p.listPrice).sort((a, b) => discountOf(b) - discountOf(a))
  const pocketMoney = products.filter((p) => p.price < 500).sort((a, b) => a.price - b.price)
  const bestSellers = products.filter((p) => p.unitsSold > 0).sort((a, b) => b.unitsSold - a.unitsSold)
  const mostExpensive = [...products].sort((a, b) => b.price - a.price).slice(0, 12)

  return (
    <>
      <Hero products={products} />
      <div className="mx-auto max-w-[1480px] space-y-4 px-4 pt-4 pb-14 sm:px-6">
        {status !== 'ready' ? (
          <LoadState />
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <QuadCard title="Under ৳500" products={pocketMoney} url="/s?max=500" />
              <QuadCard title="Gadgets" products={pick(department('Electronics'), 'Smartphone', 'VR', 'Keyboard', 'Drone')} url={departmentUrl('Electronics')} />
              <QuadCard title="Dress up" products={pick(inDepartments('Fashion', 'Footwear', 'Accessories'), 'Saree', 'Boots', 'Sunglasses', 'Jacket')} url={departmentUrl('Fashion')} />
              <QuadCard title="Aviation & Space" products={pick(department('Aviation & Space'), 'Helicopter', 'Satellite', 'Balloon', 'Jet')} url={departmentUrl('Aviation & Space')} />
            </div>
            <Shelf title="Deals" products={deals} moreUrl="/s?deals=1&sort=discount" />
            {bestSellers.length >= 4 && <Shelf title="Best sellers" products={bestSellers} moreUrl="/s?sort=popular" />}
            <Shelf title="For the kitchen shelf" products={inDepartments('Grocery', 'Home & Kitchen')} moreUrl={departmentUrl('Grocery')} />
            <Shelf title="Toys & hobbies" products={department('Toys & Hobbies')} moreUrl={departmentUrl('Toys & Hobbies')} />
            <Shelf title="Luxury" products={mostExpensive} moreUrl="/s?sort=price-desc" />
            <Shelf title="You looked at" products={recent} />
          </>
        )}
      </div>
    </>
  )
}

/** Chooses one product per keyword, so each card shows four clearly different things. */
const pick = (products: Product[], ...words: string[]) =>
  words.flatMap((w) => products.find((p) => p.name.toLowerCase().includes(w.toLowerCase())) ?? [])

function QuadCard({ title, products, url }: { title: string; products: Product[]; url: string }) {
  return (
    <section className="flex flex-col rounded-card bg-white p-5" aria-label={title}>
      <h2 className="display text-[1.35rem]">{title}</h2>
      <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-4">
        {products.slice(0, 4).map((p) => (
          <li key={p.id}>
            <Link to={`/product/${p.id}`} className="group block">
              <img src={p.imageUrl} alt="" width={800} height={800} className="aspect-[4/3] w-full rounded-[7px] bg-mist object-cover" />
              <span className="mt-1.5 line-clamp-1 text-sm leading-snug group-hover:text-brand group-hover:underline">{p.name}</span>
              <span className="tnum block text-sm font-semibold">{shortMoney(p.price)}</span>
            </Link>
          </li>
        ))}
      </ul>
      <Link to={url} className="link mt-auto pt-4 font-medium" aria-label={`See more: ${title}`}>
        See more
      </Link>
    </section>
  )
}
