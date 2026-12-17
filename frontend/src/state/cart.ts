import { useMemo } from 'react'
import { createPersistentStore, useStore } from '../lib/persistentStore'
import type { CartLine, Product } from '../lib/types'
import { useShop } from './shop'

export const cartStore = createPersistentStore<CartLine[]>('amazon2077.cart', [])

export function setQuantity(productId: number, quantity: number) {
  cartStore.set((lines) => {
    if (quantity <= 0) return lines.filter((l) => l.productId !== productId)
    return lines.some((l) => l.productId === productId)
      ? lines.map((l) => (l.productId === productId ? { ...l, quantity } : l))
      : [...lines, { productId, quantity }]
  })
}

export interface DetailedLine {
  product: Product
  quantity: number
  lineTotal: number
  /** The most this customer can order right now. */
  max: number
}

export function useCart() {
  const { products, config, deliveryFeeFor } = useShop()
  const lines = useStore(cartStore)

  return useMemo(() => {
    const limit = config?.maxQuantityPerItem ?? 10
    const detailed: DetailedLine[] = lines.flatMap((line) => {
      const product = products.find((p) => p.id === line.productId)
      if (!product) return []
      return [{ product, quantity: line.quantity, lineTotal: product.price * line.quantity, max: Math.min(limit, product.stockQuantity) }]
    })
    const subtotal = detailed.reduce((sum, l) => sum + l.lineTotal, 0)
    const deliveryFee = detailed.length ? deliveryFeeFor(subtotal) : 0
    return {
      lines: detailed,
      count: detailed.reduce((sum, l) => sum + l.quantity, 0),
      subtotal,
      deliveryFee,
      total: subtotal + deliveryFee,
      hasShortage: detailed.some((l) => l.quantity > l.max),
      quantityOf: (productId: number) => lines.find((l) => l.productId === productId)?.quantity ?? 0,
    }
  }, [lines, products, config, deliveryFeeFor])
}
