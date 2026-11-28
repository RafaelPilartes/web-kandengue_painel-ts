/** "Última alteração a 12/03/2026, 14:05" — the author is an id, so it is not shown. */
export function LastChange({ at }: { at?: unknown }) {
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
