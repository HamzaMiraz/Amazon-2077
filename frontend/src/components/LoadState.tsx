import { useEffect, useState } from 'react'
import { useShop } from '../state/shop'

/** What to show while the catalogue is loading or could not be loaded. */
export function LoadState() {
  const { status, refresh } = useShop()
  const [slow, setSlow] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 4000)
    return () => clearTimeout(timer)
  }, [])

  if (status === 'error') {
    return (
      <div className="my-6 rounded-card bg-white px-6 py-10">
        <p className="text-lg font-semibold">We couldn’t load the products</p>
        <p className="mt-1 text-muted">The shop’s server isn’t answering. Wait a moment, then try again.</p>
        <button type="button" className="btn btn-primary mt-5" onClick={() => void refresh()}>
          Try again
        </button>
      </div>
    )
  }
  return (
    <div className="my-6" role="status" aria-label="Loading products">
      {slow && (
        <p className="mb-4 rounded-card bg-white px-5 py-4 font-medium">
          The shop is waking up. The first visit can take about a minute.
        </p>
      )}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="aspect-[3/4] animate-pulse rounded-card bg-white/70" />
        ))}
      </div>
    </div>
  )
}
