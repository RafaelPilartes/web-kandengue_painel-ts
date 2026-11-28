import { Badge } from '@/components/ui/badge'
import { STATUS, type StatusDomain } from '@/constants/statusLabels'

/**
 * The one way to show a state. A value with no label renders "—" (the raw
 * value goes in the tooltip, never in the text) so a new enum value cannot
 * leak into the screen as a code.
 */
export function StatusBadge({
  domain,
  value,
  className
}: {
  domain: StatusDomain
  value: string | boolean | null | undefined
  className?: string
}) {
  const missing = value === null || value === undefined
  const entry = missing ? undefined : STATUS[domain][String(value)]

  if (!entry) {
    return (
      <span
        className="text-gray-400"
        title={missing ? undefined : String(value)}
      >
        —
      </span>
    )
  }
  return (
    <Badge tone={entry.tone} className={className}>
      {entry.label}
    </Badge>
  )
}
