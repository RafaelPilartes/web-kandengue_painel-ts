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
 */
export function EntityName({
  collection,
  id,
  showId = false
}: {
  collection: EntityCollection
  id?: string
  showId?: boolean
}) {
  const { byId } = useEntitiesByIds(collection, [id])
  const entity = id ? byId.get(id) : undefined
  const name = entity && 'name' in entity ? entity.name : undefined
  return (
    <span className="inline-flex min-w-0 flex-col gap-1">
      <span title={id && name ? id : undefined}>{name || MISSING}</span>
      {showId && id && name && <CopyField value={id} />}
    </span>
  )
}

/** A passenger, driver or administrator by id. */
export function PersonName(props: {
  collection: EntityCollection
  id?: string
  showId?: boolean
}) {
  return <EntityName {...props} />
}
