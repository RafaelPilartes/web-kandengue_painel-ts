import type { ReactNode } from 'react'

/** A label/value list for the detail drawers of the driver page. */
export function Facts({ items }: { items: [label: string, value: ReactNode][] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="mb-0.5 text-sm text-gray-500 dark:text-gray-400">{label}</dt>
          <dd className="break-words text-dark dark:text-light">{value ?? '—'}</dd>
        </div>
      ))}
    </dl>
  )
}
