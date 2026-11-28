import type { ReactNode } from 'react'
import { EmptyState } from '@/components/ui/empty-state'
import { cn } from '@/lib/tailwind-merge'

export interface DataTableColumn {
  key: string
  header: string
  align?: 'left' | 'right'
  /** Tailwind width/min-width classes, e.g. "min-w-[14rem]". */
  width?: string
  /** The header is read by screen readers only (an actions column). */
  srOnly?: boolean
}

export interface DataTableState {
  isLoading: boolean
  isError: boolean
  onRetry?: () => void
  /** Computed by the page from its own list: the table never derives it. */
  isEmpty: boolean
}

export interface DataTableEmpty {
  title: string
  description?: string
  action?: ReactNode
  /** The filters or the search hide everything: not the same as "nothing yet". */
  filtered?: boolean
}

const SKELETON_ROWS = 5

/**
 * The shell of a list table: header, loading skeleton, error, empty and
 * filtered-empty states. The rows are the page's own `<TableRow…/>` children.
 */
export function DataTable({
  columns,
  state,
  empty,
  caption,
  children
}: {
  columns: DataTableColumn[]
  state: DataTableState
  empty: DataTableEmpty
  /** Visually hidden, for screen readers. */
  caption?: string
  children: ReactNode
}) {
  const span = columns.length
  const showRows = !state.isLoading && !state.isError && !state.isEmpty

  return (
    <div className="relative w-full overflow-x-auto">
      <table className="w-full text-left text-sm text-gray-600 dark:text-gray-300">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="bg-gray-300/40 text-gray-700 dark:bg-gray-500/40 dark:text-gray-200">
          <tr>
            {columns.map(col => (
              <th
                key={col.key}
                scope="col"
                className={cn(
                  'px-3 py-3 text-xs font-semibold uppercase tracking-wide',
                  col.align === 'right' ? 'text-right' : 'text-left',
                  col.width
                )}
              >
                {col.srOnly ? <span className="sr-only">{col.header}</span> : col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody
          aria-busy={state.isLoading}
          className="[&>tr]:border-b [&>tr]:border-gray-200 dark:[&>tr]:border-gray-700 [&>tr:nth-child(even)]:bg-gray-50/70 dark:[&>tr:nth-child(even)]:bg-gray-800/30 [&>tr:hover]:bg-gray-100/70 dark:[&>tr:hover]:bg-gray-700/40"
        >
          {state.isLoading &&
            Array.from({ length: SKELETON_ROWS }, (_, row) => (
              <tr key={row} aria-hidden="true" data-testid="skeleton-row">
                {columns.map(col => (
                  <td key={col.key} className="px-3 py-4">
                    <div className="h-4 w-3/4 max-w-[10rem] animate-pulse rounded bg-gray-200 dark:bg-gray-700" />
                  </td>
                ))}
              </tr>
            ))}
          {!state.isLoading && state.isError && (
            <tr>
              <td colSpan={span}>
                <EmptyState
                  variant="error"
                  compact
                  title="Não foi possível ler a lista"
                  description="Verifique a ligação e tente de novo."
                  onRetry={state.onRetry}
                />
              </td>
            </tr>
          )}
          {!state.isLoading && !state.isError && state.isEmpty && (
            <tr>
              <td colSpan={span}>
                <EmptyState
                  variant={empty.filtered ? 'filtered' : 'empty'}
                  compact
                  title={empty.title}
                  description={empty.description}
                  action={empty.action}
                />
              </td>
            </tr>
          )}
          {showRows && children}
        </tbody>
      </table>
    </div>
  )
}
