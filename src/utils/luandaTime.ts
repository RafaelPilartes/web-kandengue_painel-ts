import { LUANDA_UTC_OFFSET_MINUTES } from '@rafaelpilartes/kandengue-shared/functions'

const MS_PER_MINUTE = 60_000
const INPUT_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/

const pad = (n: number) => String(n).padStart(2, '0')

/**
 * The value of a `datetime-local` input ("2026-12-01T09:30") for an instant,
 * read on the Luanda clock (UTC+1 all year, no DST), whatever the time zone of
 * the browser the admin is sitting in.
 */
export function toLuandaInput(date: Date): string {
  const shifted = new Date(date.getTime() + LUANDA_UTC_OFFSET_MINUTES * MS_PER_MINUTE)
  return (
    `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}` +
    `T${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}`
  )
}

/**
 * The instant a `datetime-local` value means on the Luanda clock, or null when
 * the text is not a valid date and time. `new Date(value)` would read it in
 * the browser's zone instead, which is the bug this exists to avoid.
 */
export function fromLuandaInput(value: string): Date | null {
  const m = INPUT_RE.exec(value)
  if (!m) return null
  const [y, mo, d, h, mi] = m.slice(1).map(Number)
  const utc = Date.UTC(y, mo - 1, d, h, mi) - LUANDA_UTC_OFFSET_MINUTES * MS_PER_MINUTE
  const date = new Date(utc)
  // Date.UTC rolls 31 February over to March: refuse what does not round-trip.
  return toLuandaInput(date) === value ? date : null
}

const luandaDateTime = new Intl.DateTimeFormat('pt-AO', {
  timeZone: 'Africa/Luanda',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false
})

const luandaDate = new Intl.DateTimeFormat('pt-AO', {
  timeZone: 'Africa/Luanda',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric'
})

/** "01/12/2026, 09:30" on the Luanda clock; "—" when missing or invalid. */
export function formatLuandaDateTime(value: Date | null | undefined): string {
  if (!value || Number.isNaN(value.getTime())) return '—'
  return luandaDateTime.format(value)
}

/** "01/12/2026" on the Luanda clock; "—" when missing or invalid. */
export function formatLuandaDate(value: Date | null | undefined): string {
  if (!value || Number.isNaN(value.getTime())) return '—'
  return luandaDate.format(value)
}
