import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import type { Product } from '../lib/types'
import { Price } from './Price'

/** A sideways-scrolling row of products. */
export function Shelf({ title, products, moreUrl }: { title: string; products: Product[]; moreUrl?: string }) {
  const row = useRef<HTMLUListElement>(null)
  const [edges, setEdges] = useState({ start: true, end: true })

  const measure = useCallback(() => {
    const el = row.current
    if (el) setEdges({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 })
  }, [])

  useEffect(() => {
    measure()
    const observer = new ResizeObserver(measure)
    if (row.current) observer.observe(row.current)
    return () => observer.disconnect()
  }, [measure, products.length])

  if (products.length === 0) return null

  const scroll = (direction: number) => row.current?.scrollBy({ left: direction * row.current.clientWidth * 0.8, behavior: 'smooth' })
  const arrow = 'btn btn-quiet w-11 px-0'

  return (
    <section className="rounded-card bg-white py-5" aria-label={title}>
      <div className="flex items-center justify-between gap-4 px-5">
        <h2 className="display text-2xl">{title}</h2>
        <div className="flex items-center gap-2">
          {moreUrl && (
            <Link to={moreUrl} className="link mr-1 shrink-0 font-medium">
              See all
            </Link>
          )}
          {!(edges.start && edges.end) && (
            <span className="hidden gap-2 sm:flex">
              <button type="button" className={arrow} onClick={() => scroll(-1)} disabled={edges.start} aria-label={`${title}: back`}>
                <ChevronLeft size={20} aria-hidden />
              </button>
              <button type="button" className={arrow} onClick={() => scroll(1)} disabled={edges.end} aria-label={`${title}: more`}>
                <ChevronRight size={20} aria-hidden />
              </button>
            </span>
          )}
        </div>
      </div>
      <ul ref={row} onScroll={measure} className="relative mt-4 flex snap-x scroll-px-5 gap-4 overflow-x-auto px-5 pb-2 [scrollbar-width:thin]">
        {products.map((p) => (
          <li key={p.id} className="w-40 shrink-0 snap-start sm:w-48">
            <Link to={`/product/${p.id}`} className="group block">
              <img src={p.imageUrl} alt="" width={800} height={800} loading="lazy" className="aspect-square w-full rounded-[7px] bg-mist object-cover" />
              <span className="mt-2 mb-0.5 line-clamp-2 leading-snug font-medium group-hover:text-brand group-hover:underline group-hover:underline-offset-3">
                {p.name}
              </span>
              <Price product={p} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
