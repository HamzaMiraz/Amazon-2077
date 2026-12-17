import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { getProducts, getStoreConfig } from '../lib/api'
import type { Product, StoreConfig } from '../lib/types'

interface Shop {
  products: Product[]
  config: StoreConfig | null
  status: 'loading' | 'ready' | 'error'
  refresh(): Promise<void>
  deliveryFeeFor(subtotal: number): number
}

// Free hosting puts an unused server to sleep, and waking it takes about a minute.
const KEEP_TRYING_MS = import.meta.env.DEV ? 0 : 120_000

const ShopContext = createContext<Shop | null>(null)

export function ShopProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState<Product[]>([])
  const [config, setConfig] = useState<StoreConfig | null>(null)
  const [status, setStatus] = useState<Shop['status']>('loading')

  const load = useCallback(async () => {
    try {
      const [nextProducts, nextConfig] = await Promise.all([getProducts(), getStoreConfig()])
      setProducts(nextProducts)
      setConfig(nextConfig)
      setStatus('ready')
      return true
    } catch {
      return false
    }
  }, [])

  // Keeps showing what we have if only a background refresh failed.
  const refresh = useCallback(async () => {
    if (!(await load())) setStatus((current) => (current === 'ready' ? 'ready' : 'error'))
  }, [load])

  useEffect(() => {
    let stopped = false
    const firstLoad = async () => {
      const giveUpAt = Date.now() + KEEP_TRYING_MS
      while (!stopped && !(await load())) {
        if (Date.now() >= giveUpAt) return setStatus('error')
        await new Promise((resolve) => setTimeout(resolve, 3000))
      }
    }
    void firstLoad()
    // Stock moves while the tab is in the background, so look again when the customer returns.
    const onFocus = () => void load()
    window.addEventListener('focus', onFocus)
    return () => {
      stopped = true
      window.removeEventListener('focus', onFocus)
    }
  }, [load])

  const value = useMemo<Shop>(
    () => ({
      products,
      config,
      status,
      refresh,
      deliveryFeeFor: (subtotal) => (!config || subtotal >= config.freeDeliveryThreshold ? 0 : config.deliveryFee),
    }),
    [products, config, status, refresh],
  )
  return <ShopContext value={value}>{children}</ShopContext>
}

export function useShop() {
  const shop = useContext(ShopContext)
  if (!shop) throw new Error('useShop needs ShopProvider')
  return shop
}
