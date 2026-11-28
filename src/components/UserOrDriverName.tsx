import { useEntitiesByIds } from '@/hooks/useEntitiesByIds'

/**
 * The name behind an id that may belong to a passenger or to a driver (the
 * referral owner picker offers both). Shows a dash while loading or when the
 * document is missing; the id stays in the tooltip, never in the text.
 */
export function UserOrDriverName({ id }: { id?: string }) {
  const users = useEntitiesByIds('users', [id])
  const drivers = useEntitiesByIds('drivers', [id])
  const entity = id ? (users.byId.get(id) ?? drivers.byId.get(id)) : undefined
  const name = entity && 'name' in entity ? entity.name : undefined
  return <span title={id || undefined}>{name || '—'}</span>
}
