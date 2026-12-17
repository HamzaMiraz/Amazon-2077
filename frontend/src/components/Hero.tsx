import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { departmentUrl } from '../lib/catalog'
import type { Product } from '../lib/types'

const SECONDS_PER_SLIDE = 4.5

/** One department per slide. Photos are named after the files in public/products; the first is shown large. */
const SLIDES = [
  { title: 'Gadgets', department: 'Electronics', photos: ['game-controller', 'smartphone', 'smartwatch', 'camera-drone', 'anc-headphones'] },
  { title: 'Fashion', department: 'Fashion', photos: ['leather-jacket', 'casual-polo', 'grey-hoodie'] },
  { title: 'Shoes', department: 'Footwear', photos: ['leather-boots', 'running-shoes', 'formal-loafers', 'canvas-sneakers'] },
  { title: 'Accessories', department: 'Accessories', photos: ['leather-watch', 'round-sunglasses', 'laptop-backpack', 'diamond-ring', 'leather-wallet'] },
  { title: 'Vehicles', department: 'Vehicles', photos: ['hypercar', 'sport-motorcycle', 'luxury-sedan', 'classic-scooter', 'motor-yacht'] },
  { title: 'Home', department: 'Home & Kitchen', photos: ['velvet-sofa', 'wooden-stool', 'potted-aloe', 'cast-iron-pot', 'steel-flask'] },
  { title: 'Toys', department: 'Toys & Hobbies', photos: ['toy-car', 'puzzle-cube', 'teddy-bear', 'building-blocks', 'football'] },
  { title: 'Aviation', department: 'Aviation & Space', photos: ['private-jet', 'light-helicopter', 'hot-air-balloon'] },
  { title: 'Space', department: 'Aviation & Space', photos: ['satellite', 'space-suit', 'orbital-rocket', 'space-telescope', 'space-station'] },
]

/** How far across the photo its subject is, in percent, for photos that are not centred. */
const SUBJECT_AT: Record<string, number> = {
  smartphone: 38,
  'anc-headphones': 88,
  'casual-polo': 22,
  'round-sunglasses': 24,
  'diamond-ring': 36,
  'classic-scooter': 70,
  'teddy-bear': 88,
  'light-helicopter': 33,
  'hot-air-balloon': 34,
  'space-telescope': 62,
}

const wrap = (n: number) => (n + SLIDES.length) % SLIDES.length
const source = (photo: string) => (photo === 'satellite' ? '/hero.jpg' : `/products/${photo}.jpg`)

export function Hero({ products }: { products: Product[] }) {
  const [current, setCurrent] = useState(0)
  const [playing, setPlaying] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const waiting = !playing || hovered || focused

  useEffect(() => {
    if (waiting) return
    const timer = setTimeout(() => setCurrent((n) => wrap(n + 1)), SECONDS_PER_SLIDE * 1000)
    return () => clearTimeout(timer)
  }, [current, waiting])

  // The neighbours are kept ready, so each slide fades in with its photos already loaded.
  const loaded = [wrap(current - 1), current, wrap(current + 1)]
  const control = 'grid h-11 w-11 place-items-center rounded-[10px] bg-night/80 text-white hover:bg-night'

  return (
    <section
      className="relative overflow-hidden bg-night py-1.5"
      aria-label="Featured products"
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={(e) => e.target.matches(':focus-visible') && setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      <h1 className="sr-only">Amazon 2077</h1>
      <div className="hero">
        {SLIDES.map(
          ({ title, department, photos }, slide) =>
            loaded.includes(slide) && (
              <div key={title} className="hero-slide" inert={slide !== current}>
                <ul className="hero-strip">
                  {photos.map((photo) => {
                    const product = products.find((p) => p.imageUrl.endsWith(`/${photo}.jpg`))
                    return (
                      <li key={photo}>
                        <Link to={product ? `/product/${product.id}` : departmentUrl(department)} aria-label={product?.name ?? title}>
                          <img src={source(photo)} alt="" style={{ objectPosition: `${SUBJECT_AT[photo] ?? 50}% 50%` }} />
                        </Link>
                      </li>
                    )
                  })}
                </ul>
                <Link
                  to={departmentUrl(department)}
                  className="display absolute bottom-3.5 left-4 flex h-11 items-center rounded-[10px] bg-night/80 px-4 text-lg text-white hover:bg-night sm:left-6 sm:text-2xl"
                >
                  {title}
                </Link>
              </div>
            ),
        )}
      </div>
      <div className="absolute right-4 bottom-5 z-10 flex gap-1.5 sm:right-6">
        <button type="button" className={control} onClick={() => setCurrent(wrap(current - 1))} aria-label="Previous products">
          <ChevronLeft size={20} aria-hidden />
        </button>
        <button type="button" className={control} onClick={() => setPlaying(!playing)} aria-label={playing ? 'Stop changing products' : 'Keep changing products'}>
          {playing ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}
        </button>
        <button type="button" className={control} onClick={() => setCurrent(wrap(current + 1))} aria-label="Next products">
          <ChevronRight size={20} aria-hidden />
        </button>
      </div>
    </section>
  )
}
