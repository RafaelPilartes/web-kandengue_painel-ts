import type { ReactNode } from 'react'

/**
 * The row above a list: filters on the left, the search on the right. Both
 * arrive as already-built elements; on a narrow screen they stack.
 */
export function FilterBar({
  children,
  search
}: {
  /** The filters (selects, entity pickers). */
  children?: ReactNode
  /** The search box, usually a `SearchField`. */
  search?: ReactNode
}) {
  return (
    <div className="flex w-full flex-wrap items-end justify-between gap-3">
      {children && (
        <div className="flex min-w-0 flex-1 flex-wrap items-end gap-3">
          {children}
        </div>
      )}
      {search && <div className="w-full max-w-sm min-w-[14rem]">{search}</div>}
    </div>
  )
}
