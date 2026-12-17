import { Minus, Plus, Trash2 } from 'lucide-react'
import { setQuantity } from '../state/cart'

interface Props {
  productId: number
  name: string
  quantity: number
  max: number
  wide?: boolean
}

export function QuantityStepper({ productId, name, quantity, max, wide }: Props) {
  const button = 'grid h-11 w-11 shrink-0 place-items-center rounded-[10px] hover:bg-line disabled:cursor-not-allowed disabled:opacity-35'
  return (
    <div className={`flex items-center justify-between rounded-[10px] bg-mist ${wide ? 'w-full' : ''}`} role="group" aria-label={`Quantity of ${name}`}>
      <button
        type="button"
        className={button}
        onClick={() => setQuantity(productId, Math.min(quantity - 1, Math.max(max, 1)))}
        aria-label={quantity === 1 ? `Remove ${name}` : `One less ${name}`}
      >
        {quantity === 1 ? <Trash2 size={17} aria-hidden /> : <Minus size={17} aria-hidden />}
      </button>
      <span className="tnum min-w-8 text-center font-semibold" aria-live="polite">
        {quantity}
      </span>
      <button type="button" className={button} onClick={() => setQuantity(productId, quantity + 1)} disabled={quantity >= max} aria-label={`One more ${name}`}>
        <Plus size={17} aria-hidden />
      </button>
    </div>
  )
}
