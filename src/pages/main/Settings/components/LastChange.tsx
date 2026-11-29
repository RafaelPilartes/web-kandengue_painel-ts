import { PersonName } from '@/components/ui/entity-name'

/** "Última alteração a 12/03/2026, 14:05 por Ana" — the author is resolved to a name (admins), never shown as an id. */
export function LastChange({ at, by }: { at?: unknown; by?: string | null }) {
  if (!at) return null
  const date =
    typeof (at as { toDate?: unknown }).toDate === 'function'
      ? (at as { toDate: () => Date }).toDate()
      : new Date(at as string | number | Date)
  if (Number.isNaN(date.getTime())) return null
  return (
    <p className="text-xs text-gray-500 dark:text-gray-400">
      Última alteração a{' '}
      {date.toLocaleString('pt-AO', { dateStyle: 'short', timeStyle: 'short' })}
      {by &&
        (by === 'system' ? (
          ' pelo sistema'
        ) : (
          <>
            {' '}
            por <PersonName collection="admins" id={by} />
          </>
        ))}
    </p>
  )
}

/** Shown while a section's document loads. */
export function SettingsLoading() {
  return (
    <p role="status" className="p-6 text-sm text-gray-500 dark:text-gray-400">
      A carregar…
    </p>
  )
}
