import { SlidersHorizontal } from 'lucide-react'
import { type FormEvent, type ReactNode, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { LoadState } from '../components/LoadState'
import { ProductCard } from '../components/ProductCard'
import { applyFilters, DEPARTMENTS, type Filters, SORTS } from '../lib/catalog'
import { money, plural } from '../lib/format'
import { useShop } from '../state/shop'

const PRICE_RANGES: [string, number | null, number | null][] = [
  ['Under ৳500', null, 500],
  ['৳500 to ৳5,000', 500, 5000],
  ['৳5,000 to ৳1 lakh', 5000, 100_000],
  ['৳1 lakh to ৳1 crore', 100_000, 10_000_000],
  ['Over ৳1 crore', 10_000_000, null],
]

const toPrice = (value: string | null) => (value && Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : null)

export function SearchPage() {
  const { products, status } = useShop()
  const [params, setParams] = useSearchParams()
  const [filtersOpen, setFiltersOpen] = useState(false)

  const filters: Filters = {
    query: (params.get('q') ?? '').trim(),
    department: params.get('department') ?? '',
    min: toPrice(params.get('min')),
    max: toPrice(params.get('max')),
    deals: params.get('deals') === '1',
    inStock: params.get('stock') === '1',
    sort: params.get('sort') ?? 'featured',
  }
  const results = applyFilters(products, filters)

  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    for (const [name, value] of Object.entries(changes)) {
      if (value) next.set(name, value)
      else next.delete(name)
    }
    setParams(next)
  }

  const title = filters.query ? `Results for “${filters.query}”` : filters.department || (filters.deals ? 'Deals' : 'All products')
  const countIn = (department: string) => applyFilters(products, { ...filters, department }).length

  return (
    <div className="mx-auto grid max-w-[1480px] gap-5 px-4 pt-5 pb-14 sm:px-6 lg:grid-cols-[250px_1fr]">
      <aside aria-label="Filters" className={`${filtersOpen ? '' : 'hidden'} space-y-7 self-start rounded-card bg-white p-5 lg:block`}>
        <FilterGroup title="Department">
          {['', ...DEPARTMENTS].map((name) => {
            const count = countIn(name)
            const selected = filters.department === name
            return (
              <button
                key={name}
                type="button"
                aria-pressed={selected}
                disabled={count === 0 && !selected}
                className={`flex min-h-9 w-full items-center justify-between gap-2 rounded-md px-2 text-left hover:bg-mist disabled:opacity-40 ${selected ? 'bg-mist font-bold text-brand' : ''}`}
                onClick={() => update({ department: name })}
              >
                {name || 'All departments'}
                <span className="tnum text-sm font-normal text-muted">{count}</span>
              </button>
            )
          })}
        </FilterGroup>

        <FilterGroup title="Price">
          {PRICE_RANGES.map(([label, min, max]) => {
            const selected = filters.min === min && filters.max === max
            return (
              <button
                key={label}
                type="button"
                aria-pressed={selected}
                className={`block min-h-9 w-full rounded-md px-2 text-left hover:bg-mist ${selected ? 'bg-mist font-bold text-brand' : ''}`}
                onClick={() => update(selected ? { min: null, max: null } : { min: min?.toString() ?? null, max: max?.toString() ?? null })}
              >
                {label}
              </button>
            )
          })}
          <PriceForm key={`${filters.min}-${filters.max}`} min={filters.min} max={filters.max} onApply={(min, max) => update({ min, max })} />
        </FilterGroup>

        <FilterGroup title="Show only">
          <Check label="On offer" checked={filters.deals} onChange={(v) => update({ deals: v ? '1' : null })} />
          <Check label="In stock" checked={filters.inStock} onChange={(v) => update({ stock: v ? '1' : null })} />
        </FilterGroup>
      </aside>

      <div className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-card bg-white px-5 py-4">
          <div>
            <h1 className="display text-2xl sm:text-3xl">{title}</h1>
            {status === 'ready' && (
              <p className="mt-1 text-muted" role="status">
                {plural(results.length, 'product')}
                {filters.query && filters.department && ` in ${filters.department}`}
                {(filters.min !== null || filters.max !== null) && `, ${describePrice(filters.min, filters.max)}`}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button type="button" className="btn btn-quiet lg:hidden" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)}>
              <SlidersHorizontal size={18} aria-hidden />
              Filters
            </button>
            <select aria-label="Sort by" className="field w-auto" value={filters.sort} onChange={(e) => update({ sort: e.target.value === 'featured' ? null : e.target.value })}>
              {Object.entries(SORTS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {status !== 'ready' ? (
          <LoadState />
        ) : results.length === 0 ? (
          <div className="mt-4 rounded-card bg-white px-6 py-10">
            <p className="text-lg font-semibold">Nothing matches that</p>
            <p className="mt-1 text-muted">Try fewer filters or a different word. We do have helicopters.</p>
            <Link to="/s" className="btn btn-primary mt-5">
              See all products
            </Link>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {results.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function describePrice(min: number | null, max: number | null) {
  if (min !== null && max !== null) return `${money(min)} to ${money(max)}`
  return min !== null ? `from ${money(min)}` : `up to ${money(max!)}`
}

function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 px-2 font-bold">{title}</h2>
      {children}
    </section>
  )
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-9 items-center gap-2.5 rounded-md px-2 hover:bg-mist">
      <input type="checkbox" className="h-4.5 w-4.5 accent-brand" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  )
}

function PriceForm({ min, max, onApply }: { min: number | null; max: number | null; onApply: (min: string | null, max: string | null) => void }) {
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const [low, high] = [toPrice(String(data.get('min'))), toPrice(String(data.get('max')))]
    const swapped = low !== null && high !== null && low > high
    onApply((swapped ? high : low)?.toString() ?? null, (swapped ? low : high)?.toString() ?? null)
  }
  const input = 'field min-h-10 min-w-0 px-2 text-sm'
  return (
    <form className="mt-2 flex gap-1.5 px-2" onSubmit={onSubmit}>
      <input name="min" type="number" min={0} inputMode="numeric" aria-label="Lowest price" placeholder="Min" defaultValue={min ?? ''} className={input} />
      <input name="max" type="number" min={0} inputMode="numeric" aria-label="Highest price" placeholder="Max" defaultValue={max ?? ''} className={input} />
      <button type="submit" className="btn btn-quiet min-h-10 px-3 text-sm">
        Go
      </button>
    </form>
  )
}
