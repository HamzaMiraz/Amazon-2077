import { createPersistentStore, useStore } from '../lib/persistentStore'
import type { Product } from '../lib/types'
import { useShop } from './shop'

const store = createPersistentStore<number[]>('amazon2077.recently-viewed', [])

export function rememberViewed(id: number) {
  if (store.get()[0] !== id) store.set((ids) => [id, ...ids.filter((x) => x !== id)].slice(0, 12))
}

export function useRecentlyViewed(exceptId?: number): Product[] {
  const { products } = useShop()
  return useStore(store).flatMap((id) => (id === exceptId ? [] : (products.find((p) => p.id === id) ?? [])))
}
