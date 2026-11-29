import type { ReactNode } from 'react'

import { cn } from '@/lib/tailwind-merge'

/**
 * A review-queue item as a compact card (~96 px): the whole card is one
 * button that opens the detail. No actions here: deciding needs the detail.
 */
export function ReviewCard({
  thumbnail,
  icon,
  title,
  subtitle,
  meta,
  status,
  date,
  onOpen,
  label
}: {
  /** First image; without it, an icon tile (`icon`). */
  thumbnail?: string
  icon?: ReactNode
  /** Plate, driver name, amount... */
  title: string
  /** Make · model · colour */
  subtitle?: string
  /** Up to 3 short lines: who asked, method, number of documents. */
  meta?: ReactNode[]
  /** A StatusBadge. */
  status: ReactNode
  /** Already formatted: "Submetida a 12 Nov às 14:03". */
  date: string
  onOpen: () => void
  /** Accessible name of the card button. */
  label: string
}) {
  return (
    <button
      type="button"
      data-review-card
      onClick={onOpen}
      className={cn(
        'flex w-full min-h-24 items-start gap-3 rounded-xl border border-gray-200 bg-light p-3 text-left transition-colors',
        'hover:border-gray-300 hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200',
        'dark:border-gray-700 dark:bg-dark dark:hover:border-gray-600 dark:hover:bg-gray-800'
      )}
    >
      <span className="sr-only">{label}. </span>
      <span
        aria-hidden
        className="flex h-[72px] w-[72px] shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400"
      >
        {thumbnail ? (
          <img src={thumbnail} alt="" loading="lazy" className="h-full w-full object-cover" />
        ) : (
          icon
        )}
      </span>

      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-start justify-between gap-2">
          <span className="truncate text-sm font-semibold text-dark dark:text-light">{title}</span>
          <span className="shrink-0">{status}</span>
        </span>
        {subtitle && (
          <span className="truncate text-xs text-gray-600 dark:text-gray-300">{subtitle}</span>
        )}
        {meta?.slice(0, 3).map((line, position) => (
          <span key={position} className="truncate text-xs text-gray-600 dark:text-gray-300">
            {line}
          </span>
        ))}
        <span className="mt-auto pt-1 text-xs text-gray-500 dark:text-gray-400">{date}</span>
      </span>
    </button>
  )
}

/** 1 column on mobile, 2 from `md`, 3 from `xl`. */
export function ReviewGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">{children}</div>
}

/** The loading state of a review queue: six card-shaped placeholders, announced once. */
export function ReviewGridSkeleton({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-busy="true"
      className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3"
    >
      <span className="sr-only">{label}</span>
      {Array.from({ length: 6 }, (_, i) => (
        <div
          key={i}
          aria-hidden="true"
          className="h-24 animate-pulse rounded-xl bg-gray-200 dark:bg-gray-700"
        />
      ))}
    </div>
  )
}
