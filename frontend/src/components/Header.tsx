import { FlaskConical, MapPin, Package, ShoppingBag } from 'lucide-react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { DEPARTMENTS, departmentUrl } from '../lib/catalog'
import { plural } from '../lib/format'
import { useStore } from '../lib/persistentStore'
import { useCart } from '../state/cart'
import { detailsStore } from '../state/details'
import { lab, useLab } from '../state/lab'
import { useShop } from '../state/shop'
import { Logo } from './Logo'
import { SearchBar } from './SearchBar'

export function Header({ onOpenCart }: { onOpenCart: () => void }) {
  const { count } = useCart()
  const { config } = useShop()
  const { open: labOpen } = useLab()
  const { shippingAddress } = useStore(detailsStore)
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const department = pathname === '/s' ? params.get('department') : null
  const dealsOnly = pathname === '/s' && params.get('deals') === '1' && !department

  const action = 'btn px-2 font-semibold hover:bg-night-soft sm:px-3'
  const strip = (active: boolean) =>
    `flex min-h-10 shrink-0 items-center border-b-3 px-3 text-sm font-medium hover:bg-white/10 ${active ? 'border-accent' : 'border-transparent'}`

  return (
    <header className="sticky top-0 z-20 text-white">
      <div className="bg-night">
        <div className="mx-auto grid max-w-[1480px] grid-cols-[1fr_auto] items-center gap-x-2 gap-y-2.5 px-4 py-2.5 sm:gap-x-5 sm:px-6 md:grid-cols-[auto_1fr_auto]">
          <div className="flex items-center gap-5">
            <Link to="/" aria-label="Amazon 2077, home">
              <Logo />
            </Link>
            <Link to="/checkout" className="hidden shrink-0 items-center gap-1.5 text-sm leading-tight hover:underline lg:flex">
              <MapPin size={18} aria-hidden />
              <span>
                <span className="block whitespace-nowrap text-white/75">Deliver to</span>
                <span className="block max-w-32 truncate font-semibold">{shippingAddress.city.trim() || 'Add a city'}</span>
              </span>
            </Link>
          </div>

          <SearchBar key={pathname === '/s' ? `${params.get('q')}|${department}` : 'elsewhere'} />

          <nav className="flex items-center" aria-label="Account">
            {config?.reliabilityLabEnabled && (
              <button
                type="button"
                className={`${action} ${labOpen ? 'bg-night-soft' : ''}`}
                aria-expanded={labOpen}
                aria-label="Reliability Lab"
                onClick={() => lab.set({ open: !labOpen })}
              >
                <FlaskConical size={21} aria-hidden />
                <span className="hidden 2xl:inline">Reliability Lab</span>
              </button>
            )}
            <Link to="/orders" aria-label="My Orders" className={`${action} ${pathname === '/orders' ? 'bg-night-soft' : ''}`}>
              <Package size={21} aria-hidden />
              <span className="hidden whitespace-nowrap xl:inline">My Orders</span>
            </Link>
            <button type="button" className={`${action} gap-1.5`} onClick={onOpenCart} aria-label={`Cart, ${plural(count, 'item')}`}>
              <ShoppingBag size={22} aria-hidden />
              <span className="hidden sm:inline">Cart</span>
              <span
                data-testid="cart-count"
                className="tnum grid h-6 min-w-6 place-items-center rounded-full bg-accent px-1.5 text-sm font-bold text-ink"
              >
                {count}
              </span>
            </button>
          </nav>
        </div>
      </div>

      <nav className="bg-night-soft" aria-label="Departments">
        <div className="mx-auto flex max-w-[1480px] overflow-x-auto px-1 [scrollbar-width:none] sm:px-3">
          <Link to="/s?deals=1" className={strip(dealsOnly)}>
            Deals
          </Link>
          {DEPARTMENTS.map((name) => (
            <Link key={name} to={departmentUrl(name)} className={strip(department === name)} aria-current={department === name ? 'page' : undefined}>
              {name}
            </Link>
          ))}
        </div>
      </nav>
    </header>
  )
}
