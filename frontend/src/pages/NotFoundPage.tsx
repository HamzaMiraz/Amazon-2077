import { Link } from 'react-router'

export function NotFoundPage() {
  return (
    <div className="py-16">
      <h1 className="display text-4xl">This page doesn’t exist</h1>
      <p className="mt-3 text-muted">The link may be old or mistyped.</p>
      <Link to="/" className="btn btn-primary mt-6">
        Go to the shop
      </Link>
    </div>
  )
}
