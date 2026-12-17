import type { Product } from './types'

export const DEPARTMENTS = [
  'Electronics',
  'Fashion',
  'Footwear',
  'Accessories',
  'Grocery',
  'Home & Kitchen',
  'Stationery',
  'Toys & Hobbies',
  'Vehicles',
  'Aviation & Space',
]

export const discountOf = (p: Product) => (p.listPrice ? Math.round((1 - p.price / p.listPrice) * 100) : 0)

export const departmentUrl = (department: string) => `/s?department=${encodeURIComponent(department)}`

/** Every word must appear somewhere. Matches in the name come first. */
export function searchProducts(products: Product[], query: string) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return products
  const score = (p: Product) => words.filter((w) => p.name.toLowerCase().includes(w)).length
  return products
    .filter((p) => {
      const text = `${p.name} ${p.category} ${p.description} ${p.highlights.join(' ')}`.toLowerCase()
      return words.every((w) => text.includes(w))
    })
    .sort((a, b) => score(b) - score(a))
}

export interface Filters {
  query: string
  department: string
  min: number | null
  max: number | null
  deals: boolean
  inStock: boolean
  sort: string
}

export const SORTS: Record<string, string> = {
  featured: 'Featured',
  'price-asc': 'Price: low to high',
  'price-desc': 'Price: high to low',
  popular: 'Best selling',
  discount: 'Biggest discount',
}

export function applyFilters(products: Product[], f: Filters) {
  const found = searchProducts(products, f.query).filter(
    (p) =>
      (!f.department || p.category === f.department) &&
      (f.min === null || p.price >= f.min) &&
      (f.max === null || p.price <= f.max) &&
      (!f.deals || p.listPrice !== null) &&
      (!f.inStock || p.stockQuantity > 0),
  )
  const order: Record<string, (a: Product, b: Product) => number> = {
    'price-asc': (a, b) => a.price - b.price,
    'price-desc': (a, b) => b.price - a.price,
    popular: (a, b) => b.unitsSold - a.unitsSold,
    discount: (a, b) => discountOf(b) - discountOf(a),
  }
  const compare = order[f.sort]
  return compare ? [...found].sort(compare) : found
}
