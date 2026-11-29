/** Registration date in the Angolan locale; "—" when the document has none. */
export function formatRegisteredAt(value: unknown): string {
  if (!value) return '—'
  const date =
    typeof (value as { toDate?: unknown }).toDate === 'function'
      ? (value as { toDate: () => Date }).toDate()
      : new Date(value as string | number | Date)
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString('pt-AO', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      })
}
