import type { ReactNode } from 'react'
import { cn } from '@/lib/tailwind-merge'

/** A surface section of a page, with an optional heading row. */
export function Panel({
  title,
  description,
  actions,
  className,
  children
}: {
  title?: string
  /** One sentence under the title: what the section is for. */
  description?: string
  actions?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <section
      className={cn(
        'flex w-full flex-col gap-4 rounded-md bg-light p-4 md:p-6 dark:bg-dark',
        className
      )}
    >
      {(title || description || actions) && (
        <div
          className={cn(
            'flex flex-wrap justify-between gap-3',
            description ? 'items-start' : 'items-center'
          )}
        >
          {(title || description) && (
            <div className="flex min-w-0 flex-col gap-1">
              {title && (
                <h2 className="text-lg font-semibold text-dark dark:text-light">
                  {title}
                </h2>
              )}
              {description && (
                <p className="max-w-[70ch] text-sm text-gray-600 dark:text-gray-300">
                  {description}
                </p>
              )}
            </div>
          )}
          {actions}
        </div>
      )}
      {children}
    </section>
  )
}

/** A `Panel` meant for a page section: the same component, named for its role. */
export const Section = Panel
