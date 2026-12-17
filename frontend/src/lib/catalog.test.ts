import { describe, expect, it } from 'vitest'
import { applyFilters, discountOf, type Filters, searchProducts } from './catalog'
import type { Product } from './types'

const product = (id: number, name: string, category: string, price: number, extra: Partial<Product> = {}): Product => ({
  id, name, category, price, description: '', listPrice: null, imageUrl: '', stockQuantity: 5, highlights: [], unitsSold: 0, ...extra,
})
const pen = product(1, 'Ballpoint Pen', 'Stationery', 45)
const pencils = product(2, 'Colour Pencil Set', 'Stationery', 320, { listPrice: 400, description: 'Better than a ballpoint' })
const satellite = product(3, 'Satellite', 'Aviation & Space', 4_500_000_000, { stockQuantity: 0, unitsSold: 9 })
const all = [pencils, pen, satellite]
const filters = (f: Partial<Filters>): Filters => ({ query: '', department: '', min: null, max: null, deals: false, inStock: false, sort: 'featured', ...f })

describe('catalogue', () => {
  it('finds every word and puts name matches first', () => {
    expect(searchProducts(all, 'ballpoint')).toEqual([pen, pencils])
    expect(searchProducts(all, 'pen  SET')).toEqual([pencils])
    expect(searchProducts(all, 'submarine')).toEqual([])
  })

  it('combines filters', () => {
    expect(applyFilters(all, filters({ department: 'Stationery', max: 100 }))).toEqual([pen])
    expect(applyFilters(all, filters({ inStock: true }))).not.toContain(satellite)
    expect(applyFilters(all, filters({ deals: true }))).toEqual([pencils])
  })

  it('sorts without changing the original list', () => {
    expect(applyFilters(all, filters({ sort: 'price-asc' }))).toEqual([pen, pencils, satellite])
    expect(applyFilters(all, filters({ sort: 'popular' }))[0]).toBe(satellite)
    expect(all[0]).toBe(pencils)
  })

  it('calculates the discount', () => {
    expect(discountOf(pencils)).toBe(20)
    expect(discountOf(pen)).toBe(0)
  })
})
