import { Search } from 'lucide-react'
import { type FormEvent, type KeyboardEvent, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { DEPARTMENTS, searchProducts } from '../lib/catalog'
import { shortMoney } from '../lib/format'
import { useShop } from '../state/shop'

const MAX_SUGGESTIONS = 7

export function SearchBar() {
  const { products } = useShop()
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const onSearchPage = pathname === '/s'
  const [text, setText] = useState(onSearchPage ? (params.get('q') ?? '') : '')
  const [department, setDepartment] = useState(onSearchPage ? (params.get('department') ?? '') : '')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)

  const scope = department ? products.filter((p) => p.category === department) : products
  const suggestions = text.trim() ? searchProducts(scope, text).slice(0, MAX_SUGGESTIONS) : []
  const showList = open && suggestions.length > 0

  const search = () => {
    const next = new URLSearchParams()
    if (text.trim()) next.set('q', text.trim())
    if (department) next.set('department', department)
    setOpen(false)
    navigate(`/s?${next}`)
  }

  const choose = (id: number) => {
    setOpen(false)
    setText('')
    navigate(`/product/${id}`)
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    const picked = showList ? suggestions[active] : undefined
    if (picked) choose(picked.id)
    else search()
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') setOpen(false)
    if (!showList || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return
    event.preventDefault()
    const step = event.key === 'ArrowDown' ? 1 : -1
    // -1 is "nothing picked", so the arrows cycle through the text box as well.
    setActive((i) => ((i + 1 + step + suggestions.length + 1) % (suggestions.length + 1)) - 1)
  }

  return (
    <form
      role="search"
      className="relative order-last col-span-2 md:order-none md:col-span-1"
      onSubmit={onSubmit}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
    >
      <div className="flex h-11 overflow-hidden rounded-[10px] bg-white text-ink focus-within:outline-3 focus-within:outline-accent">
        <select
          aria-label="Department to search"
          className="hidden w-auto max-w-40 border-r border-line bg-mist px-3 text-sm outline-none lg:block"
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
        >
          <option value="">All departments</option>
          {DEPARTMENTS.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        <input
          type="text"
          role="combobox"
          aria-label="Search products"
          aria-expanded={showList}
          aria-controls="search-suggestions"
          aria-activedescendant={showList && active >= 0 ? `suggestion-${active}` : undefined}
          aria-autocomplete="list"
          autoComplete="off"
          enterKeyHint="search"
          placeholder="Search Amazon 2077"
          className="min-w-0 flex-1 px-4 outline-none placeholder:text-muted"
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            setActive(-1)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        <button type="submit" aria-label="Search" className="grid w-13 shrink-0 place-items-center bg-accent outline-none hover:bg-accent-deep focus-visible:bg-accent-deep">
          <Search size={21} aria-hidden />
        </button>
      </div>

      {showList && (
        <ul id="search-suggestions" role="listbox" aria-label="Suggestions" className="absolute inset-x-0 top-full mt-1.5 overflow-hidden rounded-[10px] bg-white py-1.5 text-ink shadow-xl">
          {suggestions.map((p, i) => (
            <li
              key={p.id}
              id={`suggestion-${i}`}
              role="option"
              aria-selected={i === active}
              className={`flex cursor-pointer items-center gap-3 px-4 py-1.5 ${i === active ? 'bg-mist' : ''}`}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => {
                e.preventDefault()
                choose(p.id)
              }}
            >
              <img src={p.imageUrl} alt="" width={40} height={40} className="h-10 w-10 rounded-md object-cover" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{p.name}</span>
                <span className="block truncate text-sm text-muted">{p.category}</span>
              </span>
              <span className="tnum shrink-0 text-sm font-semibold">{shortMoney(p.price)}</span>
            </li>
          ))}
        </ul>
      )}
    </form>
  )
}
