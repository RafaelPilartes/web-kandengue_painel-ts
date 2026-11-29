/** Date in the Angolan locale; "—" when missing or invalid. */
export function formatDatePtAo(value: Date | null | undefined): string {
  if (!value || Number.isNaN(value.getTime())) return '—'
  return value.toLocaleDateString('pt-AO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  })
}

/** Date and time in the Angolan locale; "—" when missing or invalid. */
export function formatDateTimePtAo(value: Date | null | undefined): string {
  if (!value || Number.isNaN(value.getTime())) return '—'
  return `${formatDatePtAo(value)} ${value.toLocaleTimeString('pt-AO', {
    hour: '2-digit',
    minute: '2-digit'
  })}`
}
