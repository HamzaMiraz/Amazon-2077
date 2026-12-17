import { Link } from 'react-router'
import { DEPARTMENTS, departmentUrl } from '../lib/catalog'
import { Logo } from './Logo'

export function Footer() {
  return (
    <footer className="bg-night text-white">
      <button type="button" className="block w-full bg-night-soft py-3.5 text-sm font-medium hover:bg-brand-deep" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
        Back to top
      </button>
      <div className="mx-auto grid max-w-[1480px] gap-10 px-4 py-10 sm:px-6 md:grid-cols-[1fr_2fr_1fr]">
        <div>
          <Logo />
        </div>
        <nav aria-label="All departments">
          <h2 className="font-bold">Departments</h2>
          <ul className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 text-white/80">
            {DEPARTMENTS.map((name) => (
              <li key={name}>
                <Link to={departmentUrl(name)} className="hover:text-white hover:underline">
                  {name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Your shopping">
          <h2 className="font-bold">Your shopping</h2>
          <ul className="mt-3 space-y-2 text-white/80">
            <li>
              <Link to="/orders" className="hover:text-white hover:underline">
                My Orders
              </Link>
            </li>
            <li>
              <Link to="/s?deals=1" className="hover:text-white hover:underline">
                Deals
              </Link>
            </li>
            <li>
              <a href="/products/CREDITS.md" className="hover:text-white hover:underline">
                Photo credits
              </a>
            </li>
          </ul>
        </nav>
      </div>
      <p className="mx-auto max-w-[1480px] border-t border-white/15 px-4 py-5 text-sm text-white/75 sm:px-6">
        A student demo project. Not affiliated with or endorsed by Amazon.com, Inc. No payments are taken and nothing is shipped.
      </p>
    </footer>
  )
}
