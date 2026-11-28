import { Link } from 'react-router'
import { EmptyState } from '@/components/ui'

export function NotFound() {
  return (
    <EmptyState title="Page not found">
      <Link to="/" className="font-medium text-brand-700 underline">
        Back to weeks
      </Link>
    </EmptyState>
  )
}
