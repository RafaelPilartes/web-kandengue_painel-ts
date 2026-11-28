import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'

interface QueryState {
  isLoading: boolean
  isError: boolean
  onRetry: () => void
}

/**
 * A figure that only shows once it is real: a dash while loading, and a retry
 * when the read failed. A total that could not be read must never look like 0.
 */
export function KpiValue({
  isLoading,
  isError,
  onRetry,
  children
}: QueryState & { children: ReactNode }) {
  if (isError) {
    return (
      <span className="flex flex-wrap items-center gap-2 text-sm font-normal text-primary-300 dark:text-primary-100">
        Não foi possível ler.
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Tentar de novo
        </Button>
      </span>
    )
  }
  if (isLoading) {
    return (
      <span aria-busy="true" aria-label="A carregar">
        —
      </span>
    )
  }
  return <>{children}</>
}

/**
 * The line under a block of daily-summary figures: loading, a failed read
 * with a retry, or the "updated at" note.
 */
export function SummaryStatus({
  isLoading,
  isError,
  onRetry,
  updated,
  gapWarning
}: QueryState & { updated: ReactNode; gapWarning?: string | null }) {
  if (isError) {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center gap-2 text-sm text-primary-300 dark:text-primary-100"
      >
        Não foi possível ler os resumos diários. Os valores abaixo não estão
        disponíveis.
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Tentar de novo
        </Button>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-1">
      {!isLoading && gapWarning && (
        <p role="status" className="text-xs font-medium text-amber-700 dark:text-amber-400">
          {gapWarning}
        </p>
      )}
      <p className="text-xs text-gray-500 dark:text-gray-400">
        {isLoading ? 'A carregar resumos…' : updated}
      </p>
    </div>
  )
}
