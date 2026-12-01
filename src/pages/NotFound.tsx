import { Link } from 'react-router-dom'
import { EmptyState } from '@/components/ui'

export function NotFound() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <EmptyState icon="search" title="Page not found">
        <p>That page doesn’t exist (or has moved).</p>
        <Link to="/" className="btn-primary mt-4">
          Back to the dashboard
        </Link>
      </EmptyState>
    </div>
  )
}
