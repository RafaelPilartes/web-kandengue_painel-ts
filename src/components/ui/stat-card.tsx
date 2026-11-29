import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { KpiValue } from '@/components/ui/summary-state'
import { cn } from '@/lib/tailwind-merge'

export type StatTone = 'neutral' | 'brand' | 'warning' | 'danger'

const valueTone: Record<StatTone, string> = {
  neutral: 'text-dark dark:text-light',
  brand: 'text-secondary-300 dark:text-secondary-100',
  warning: 'text-amber-700 dark:text-amber-400',
  danger: 'text-primary-300 dark:text-primary-100'
}

/**
 * One figure with its label. The value arrives already formatted
 * (`formatKwanza`, ...): this card never counts or receives lists. With
 * `query`, a read that failed shows a retry instead of a figure, so a failed
 * total never looks like 0.
 */
export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'neutral',
  to,
  query,
  className: extraClassName
}: {
  label: string
  value: ReactNode
  hint?: string
  icon?: ReactNode
  tone?: StatTone
  /** The whole card becomes a link. */
  to?: string
  /** Extra classes on the card, e.g. a border when it sits inside a Panel. */
  className?: string
  query?: { isLoading: boolean; isError: boolean; onRetry: () => void }
}) {
  // A retry button cannot live inside a link, so a failed read drops the link.
  const asLink = to && !query?.isError
  const className = cn(
    'flex w-full flex-col gap-1 rounded-md bg-light p-5 dark:bg-dark',
    asLink &&
      'transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200',
    extraClassName
  )
  const body = (
    <>
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-gray-600 dark:text-gray-300">
          {label}
        </span>
        {icon && (
          <span className="text-gray-400 dark:text-gray-500" aria-hidden="true">
            {icon}
          </span>
        )}
      </div>
      <p
        className={cn(
          'text-2xl font-bold tabular-nums',
          valueTone[tone]
        )}
      >
        {query ? <KpiValue {...query}>{value}</KpiValue> : value}
      </p>
      {hint && (
        <span className="text-xs text-gray-500 dark:text-gray-400">{hint}</span>
      )}
    </>
  )
  return asLink ? (
    <Link to={to} className={className}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  )
}
