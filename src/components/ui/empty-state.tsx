import type { ReactNode } from 'react'
import { AlertTriangle, SearchX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/tailwind-merge'

/** `empty`: nothing yet. `filtered`: the filters hide everything. `error`: the read failed. */
export type EmptyStateVariant = 'empty' | 'filtered' | 'error'

/** What to show when a list is empty: say why, and what to do next. */
export function EmptyState({
  icon,
  title,
  description,
  action,
  variant = 'empty',
  onRetry,
  compact = false
}: {
  icon?: ReactNode
  title: string
  description?: string
  action?: ReactNode
  variant?: EmptyStateVariant
  /** Adds a "Tentar de novo" button. */
  onRetry?: () => void
  /** Tighter spacing, for a table row or a tab. */
  compact?: boolean
}) {
  const shownIcon =
    icon ??
    (variant === 'error' ? (
      <AlertTriangle size={32} aria-hidden="true" />
    ) : variant === 'filtered' ? (
      <SearchX size={32} aria-hidden="true" />
    ) : null)

  return (
    <div
      role={variant === 'error' ? 'alert' : undefined}
      className={cn(
        'flex flex-col items-center gap-2 px-6 text-center',
        compact ? 'py-6' : 'py-12'
      )}
    >
      {shownIcon && (
        <div
          className={cn(
            'mb-1',
            variant === 'error'
              ? 'text-primary-300 dark:text-primary-100'
              : 'text-gray-400 dark:text-gray-500'
          )}
        >
          {shownIcon}
        </div>
      )}
      <p className="text-base font-semibold text-dark dark:text-light">
        {title}
      </p>
      {description && (
        <p className="max-w-[48ch] text-sm text-gray-600 dark:text-gray-300">
          {description}
        </p>
      )}
      {(onRetry || action) && (
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          {onRetry && (
            <Button variant="secondary" size="sm" onClick={onRetry}>
              Tentar de novo
            </Button>
          )}
          {action}
        </div>
      )}
    </div>
  )
}
