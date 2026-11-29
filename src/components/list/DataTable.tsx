import { useId, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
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
  /**
   * How the cell shows in the stacked card below 768 px.
   * 'title'   - first line, bold, no label (the identification);
   * 'meta'    - inline chip or small text on one wrapped line (default);
   * 'hide'    - not shown on narrow screens (it stays in the detail);
   * 'actions' - pinned to the top-right corner of the card.
   * Default: 'actions' when `srOnly`, otherwise 'meta'.
   */
  mobile?: 'title' | 'meta' | 'hide' | 'actions'
  /**
   * Show the header as a visible label before the value in the card. Default
   * false: the label stays for screen readers only and the cell reads as a
   * chip (badges) or small muted text.
   */
  mobileLabel?: boolean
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

/** Escapes a header so it can sit inside a CSS string in a `<style>` element. */
function cssString(value: string) {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/</g, '\\3c ')
    .replace(/\n/g, ' ')
}

/**
 * Scoped stylesheet that stacks the rows into compact cards below `md`
 * (768 px). Labels come from `columns`, the same array that draws the `<th>`.
 */
function stackedCss(scope: string, columns: DataTableColumn[]) {
  const root = `[data-dt="${scope}"]`
  const row = `${root} tbody > tr:not([data-dt-static])`
  const rules = columns.map((col, i) => {
    const role = col.mobile ?? (col.srOnly ? 'actions' : 'meta')
    const cell = `${row} > td:nth-child(${i + 1})`
    switch (role) {
      case 'hide':
        return `${cell}{display:none}`
      case 'title':
        return `${cell}{flex:1 0 100%;padding-right:2.5rem!important;min-width:0}`
      case 'actions':
        return `${cell}{position:absolute;top:.25rem;right:.25rem;padding:0;width:auto}`
      default:
        return (
          `${cell}{display:inline-flex;align-items:center;gap:.375rem;font-size:.75rem;line-height:1rem}` +
          (col.mobileLabel
            ? `${cell}::before{content:"${cssString(col.header)}";flex:none;font-size:.6875rem;` +
              `font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:#6b7280}` +
              `.dark ${cell}::before{color:#9ca3af}`
            : `${cell}::before{content:"${cssString(col.header)}";position:absolute;width:1px;height:1px;` +
              `overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap}`)
        )
    }
  })
  return (
    `@media (max-width:767px){` +
    `${root}{overflow:visible}` +
    `${root} table,${root} tbody,${root} tbody>tr,${root} tbody>tr>td{display:block;width:auto;min-width:0;max-width:none}` +
    `${root} thead{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap}` +
    `${row}{position:relative;display:flex;flex-wrap:wrap;align-items:center;gap:.375rem .625rem;margin-bottom:.5rem;padding:.625rem .75rem;` +
    `border:1px solid #e5e7eb;border-radius:.375rem;background:transparent!important}` +
    `.dark ${row}{border-color:#374151}` +
    `${row} > td{padding:0!important}` +
    `${rules.join('')}` +
    `}`
  )
}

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
  const scope = useId()
  const showRows = !state.isLoading && !state.isError && !state.isEmpty

  return (
    <div data-dt={scope} className="relative w-full overflow-x-auto">
      <style>{stackedCss(scope, columns)}</style>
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
              <tr key={row} aria-hidden="true" data-testid="skeleton-row" data-dt-static>
                {columns.map(col => (
                  <td key={col.key} className="px-3 py-4">
                    <div className="h-4 w-3/4 max-w-[10rem] animate-pulse rounded bg-gray-200 dark:bg-gray-700" />
                  </td>
                ))}
              </tr>
            ))}
          {!state.isLoading && state.isError && (
            <tr data-dt-static>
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
            <tr data-dt-static>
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

const INTERACTIVE =
  'a, button, input, select, textarea, label, summary, [role=menu], [role=menuitem], [role=button], [role=checkbox], [role=switch], [data-row-ignore]'

/**
 * A list row that opens its detail: focusable, opens on click or Enter/Space,
 * and ignores clicks on links, buttons and menus inside it. Without `onOpen`
 * it is a plain row.
 */
export function DataRow({
  onOpen,
  label,
  className,
  children
}: {
  onOpen?: () => void
  /** Accessible name of the row, e.g. "Abrir Ana Silva". */
  label?: string
  className?: string
  children: ReactNode
}) {
  if (!onOpen) return <tr className={className}>{children}</tr>

  const handleClick = (event: MouseEvent<HTMLTableRowElement>) => {
    if ((event.target as HTMLElement).closest(INTERACTIVE)) return
    // Dragging to copy a phone or an email ends in a click on the row: not an open.
    if (window.getSelection()?.toString()) return
    onOpen()
  }
  const handleKeyDown = (event: KeyboardEvent<HTMLTableRowElement>) => {
    if (event.target !== event.currentTarget) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onOpen()
    }
  }

  return (
    <tr
      data-row-open
      tabIndex={0}
      aria-label={label}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      className={cn(
        'cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-200',
        // `box-shadow` is not painted on table rows by every engine: tint the cells
        // and mark the first one too, so a keyboard-focused row is never unmarked.
        'focus-visible:[&>td]:bg-primary-50 dark:focus-visible:[&>td]:bg-gray-700',
        'focus-visible:[&>td:first-child]:shadow-[inset_3px_0_0_theme(colors.primary.200)]',
        className
      )}
    >
      {children}
    </tr>
  )
}
