import { X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { money, plural } from '../lib/format'
import { useCart } from '../state/cart'
import { useCheckout } from '../state/checkout'
import { useShop } from '../state/shop'
import { CartLines, Totals } from './CartLines'

export function CartDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const cart = useCart()
  const { config } = useShop()
  const { state } = useCheckout()
  const untilFree = config ? config.freeDeliveryThreshold - cart.subtotal : 0

  useEffect(() => {
    const dialog = ref.current
    if (open && !dialog?.open) dialog?.showModal()
    if (!open && dialog?.open) dialog.close()
  }, [open])

  return (
    <dialog ref={ref} className="drawer bg-white text-ink" aria-label="Cart" onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between px-5 pt-5 pb-3">
          <h2 className="display text-2xl">Cart</h2>
          <button type="button" className="btn btn-quiet w-11 px-0" onClick={onClose} aria-label="Close cart">
            <X size={20} aria-hidden />
          </button>
        </div>

        {cart.lines.length === 0 ? (
          <div className="px-5 py-8">
            <p className="text-lg font-semibold">Your cart is empty</p>
            <p className="mt-1 text-muted">Add something you like and it will wait for you here.</p>
            <button type="button" className="btn btn-primary mt-5" onClick={onClose}>
              Keep shopping
            </button>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-5">
              <CartLines lines={cart.lines} locked={state.phase === 'SUBMITTING'} />
            </div>
            <div className="border-t border-line p-5">
              {untilFree > 0 && <p className="mb-3 text-sm text-good">Add {money(untilFree)} more for free delivery.</p>}
              <Totals {...cart} />
              <Link to="/checkout" className="btn btn-primary mt-4 w-full" onClick={onClose}>
                Checkout, {plural(cart.count, 'item')}
              </Link>
            </div>
          </>
        )}
      </div>
    </dialog>
  )
}
