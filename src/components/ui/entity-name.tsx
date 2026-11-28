import {
  useEntitiesByIds,
  type EntityCollection
} from '@/hooks/useEntitiesByIds'
import { CopyField } from '@/components/CopyField'

const MISSING = '—'

/**
 * Shows who an id belongs to. While the read is loading, or when the document
 * is missing, it shows a dash: the raw id is never the main text. The id is
 * available on hover, or as a copyable field with `showId`.
 *
 * `collections` is for an id that may belong to one of two collections (the
 * referral owner picker offers passengers and drivers): they are tried in
 * order, and the second is only read when the first answered with no document.
 * The pair is fixed per call site, because each one is a hook.
 */
export function EntityName({
  collection,
  collections,
  id,
  showId = false
}: {
  collection?: EntityCollection
  collections?: readonly [EntityCollection, EntityCollection]
  id?: string
  showId?: boolean
}) {
  const first = collections?.[0] ?? collection ?? 'users'
  const second = collections?.[1]
  const primary = useEntitiesByIds(first, [id])
  const found = !!id && primary.byId.has(id)
  // Wait for the first answer: a second read while it loads is the waste to avoid.
  const secondary = useEntitiesByIds(
    second ?? first,
    [second && !primary.isLoading && !found ? id : undefined]
  )
  const entity = id ? (primary.byId.get(id) ?? secondary.byId.get(id)) : undefined
  const name = entity && 'name' in entity ? entity.name : undefined
  return (
    <span className="inline-flex min-w-0 flex-col gap-1">
      <span title={id || undefined}>{name || MISSING}</span>
      {showId && id && <CopyField value={id} />}
    </span>
  )
}

/** A passenger, driver or administrator by id. */
export function PersonName(props: {
  collection?: EntityCollection
  collections?: readonly [EntityCollection, EntityCollection]
  id?: string
  showId?: boolean
}) {
  return <EntityName {...props} />
}
