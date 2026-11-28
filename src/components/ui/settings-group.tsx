import type { ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { Panel } from '@/components/ui/panel'

/**
 * A group of related settings or form fields. The rarely used ones go in
 * `advanced`, a native `<details>`: closed by default, keyboard accessible,
 * and its fields stay mounted so a form still registers them.
 */
export function SettingsGroup({
  title,
  description,
  advanced,
  className,
  children
}: {
  title: string
  description?: string
  advanced?: {
    /** Default "Avançado". */
    label?: string
    /** Open from the start, e.g. when a hidden field has an error. */
    defaultOpen?: boolean
    children: ReactNode
  }
  className?: string
  children: ReactNode
}) {
  return (
    <Panel title={title} description={description} className={className}>
      {children}
      {advanced && (
        <details
          open={advanced.defaultOpen}
          className="group rounded-lg border border-gray-200 dark:border-gray-700"
        >
          <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg px-4 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200 dark:text-gray-200 dark:hover:bg-gray-700/40 [&::-webkit-details-marker]:hidden">
            <ChevronRight
              size={16}
              aria-hidden="true"
              className="transition-transform group-open:rotate-90"
            />
            {advanced.label ?? 'Avançado'}
          </summary>
          <div className="flex flex-col gap-4 border-t border-gray-200 p-4 dark:border-gray-700">
            {advanced.children}
          </div>
        </details>
      )}
    </Panel>
  )
}
