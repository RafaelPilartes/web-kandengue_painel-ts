import type { ComponentProps, ReactNode } from 'react'
import { PageHeader } from '@/components/ui/page-header'
import { Panel } from '@/components/ui/panel'
import { FilterBar } from '@/components/ui/filter-bar'

/**
 * The frame of a list screen. It never sees the items: the page builds the
 * filters, the search, the export button, the table and the footer (with its
 * own queries and counts) and this component only puts them in place.
 */
export function ListPage({
  header,
  filters,
  search,
  exportButton,
  primaryAction,
  children,
  footer
}: {
  header: Omit<ComponentProps<typeof PageHeader>, 'actions'>
  /** The page's own filter controls. */
  filters?: ReactNode
  /** A `SearchField` wired by the page to its `useSearchTerm`. */
  search?: ReactNode
  /** The page's `ExportListButton`, as built. */
  exportButton?: ReactNode
  /** The main action, e.g. "Criar motorista". */
  primaryAction?: ReactNode
  /** Usually a `DataTable`. */
  children: ReactNode
  /** The page's `ListFooter`, as built. */
  footer: ReactNode
}) {
  return (
    <div className="flex h-full w-full flex-col gap-6">
      <PageHeader
        {...header}
        actions={
          (exportButton || primaryAction) && (
            <>
              {exportButton}
              {primaryAction}
            </>
          )
        }
      />
      {(filters || search) && <FilterBar search={search}>{filters}</FilterBar>}
      <Panel>
        {children}
        {footer}
      </Panel>
    </div>
  )
}
