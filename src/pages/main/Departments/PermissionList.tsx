import {
  ADMIN_PERMISSION_GROUPS,
  ADMIN_PERMISSION_LABELS
} from '@rafaelpilartes/kandengue-shared/constants'
import type { AdminPermission } from '@rafaelpilartes/kandengue-shared/types'
import { Check } from 'lucide-react'

/**
 * Read-only list of permissions, grouped the way the lib groups them and
 * labelled with the lib's labels. Groups with none of the given permissions
 * are left out.
 */
export function PermissionList({
  permissions,
  emptyText = 'Nenhuma permissão.'
}: {
  permissions: AdminPermission[]
  emptyText?: string
}) {
  const groups = ADMIN_PERMISSION_GROUPS.map(g => ({
    label: g.label,
    items: g.permissions.filter(p => permissions.includes(p))
  })).filter(g => g.items.length > 0)

  if (groups.length === 0) {
    return (
      <p className="text-sm text-gray-500 dark:text-gray-400">{emptyText}</p>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {groups.map(group => (
        <div key={group.label} className="flex flex-col gap-1.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
            {group.label}
          </p>
          <ul className="flex flex-col gap-1">
            {group.items.map(p => (
              <li
                key={p}
                className="flex items-start gap-2 text-sm text-dark dark:text-light"
              >
                <Check
                  size={14}
                  aria-hidden="true"
                  className="mt-1 shrink-0 text-emerald-600 dark:text-emerald-400"
                />
                {ADMIN_PERMISSION_LABELS[p]}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}
