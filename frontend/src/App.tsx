import { useEffect, useState } from 'react'
import { Outlet, Route, Routes, useLocation, useSearchParams } from 'react-router'
import { CartDrawer } from './components/CartDrawer'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { LabDrawer } from './components/LabDrawer'
import { CheckoutPage } from './pages/CheckoutPage'
import { HomePage } from './pages/HomePage'
import { NotFoundPage } from './pages/NotFoundPage'
import { OrderConfirmedPage } from './pages/OrderConfirmedPage'
import { OrdersPage } from './pages/OrdersPage'
import { ProductPage } from './pages/ProductPage'
import { SearchPage } from './pages/SearchPage'
import { CheckoutProvider } from './state/checkout'
import { useLab } from './state/lab'
import { ShopProvider, useShop } from './state/shop'

export function App() {
  return (
    <ShopProvider>
      <CheckoutProvider>
        <Layout />
      </CheckoutProvider>
    </ShopProvider>
  )
}

function Layout() {
  const [cartOpen, setCartOpen] = useState(false)
  const { config } = useShop()
  const { open: labOpen } = useLab()
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const showLab = labOpen && !!config?.reliabilityLabEnabled
  const searchScope = `${params.get('q') ?? ''}|${params.get('department') ?? ''}`

  useEffect(() => {
    window.scrollTo(0, 0)
    setCartOpen(false)
  }, [pathname, searchScope])

  return (
    <div className={showLab ? 'lg:pr-[400px]' : undefined}>
      <Header onOpenCart={() => setCartOpen(true)} />
      <main className="min-h-[70vh]">
        <Routes>
          <Route index element={<HomePage />} />
          <Route path="s" element={<SearchPage />} />
          <Route path="product/:id" element={<ProductPage />} />
          <Route element={<NarrowPage />}>
            <Route path="checkout" element={<CheckoutPage />} />
            <Route path="order-confirmed/:orderId" element={<OrderConfirmedPage />} />
            <Route path="orders" element={<OrdersPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </main>
      <Footer />
      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
      {showLab && <LabDrawer />}
    </div>
  )
}

function NarrowPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 pb-14 sm:px-6">
      <Outlet />
    </div>
  )
}
