import React from 'react'
import type { AdminInterface } from '../../interfaces/IAdmin'
import { getAdminRoleLabel } from '../../utils/gettersLabels'
import { DataRow } from '@/components/list/DataTable'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { StatusBadge } from '@/components/ui/status-badge'
import { formatRegisteredAt } from '@/utils/registeredAt'
import type { AdminRow } from '@/modules/Api/rest/adminAccess.dao'

interface TableRowProps {
  rowItem: AdminInterface
  /** Opens the read-only detail drawer. */
  onOpen: (item: AdminInterface) => void
  /** Department and level come from the API directory, not the Firestore entity. */
  access?: AdminRow
  departmentName?: string
  /** The name of the admin's profile, looked up by the page. */
  profileName?: string
}

/*
 * Nothing is edited or deleted from the row: the detail drawer opens on click
 * and "Editar" lives there. Deleting an admin is not offered anywhere because
 * the Firestore rules refuse it; it has to go through the API with an audit
 * line first.
 */
const TableRow: React.FC<TableRowProps> = ({
  rowItem,
  onOpen,
  access,
  departmentName,
  profileName
}) => {
  return (
    <DataRow onOpen={() => onOpen(rowItem)} label={`Abrir ${rowItem.name}`}>
      <td className="px-3 py-3">
        <div className="flex flex-row items-center justify-start gap-3">
          <Avatar src={rowItem.photo} alt={rowItem.name} size="sm" />
          <div className="flex min-w-0 flex-col items-start" title={`Código: ${rowItem.id}`}>
            <span className="text-sm font-semibold text-dark dark:text-light">
              {rowItem.name}
            </span>
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {rowItem.email}
            </span>
          </div>
        </div>
      </td>
      <td className="px-3 py-3">
        <div className="flex flex-col items-start gap-1">
          <span>{departmentName ?? getAdminRoleLabel(rowItem.role)}</span>
          {access?.is_direction ? (
            <Badge tone="brand">Direcção</Badge>
          ) : profileName ? (
            <Badge tone="neutral">{profileName}</Badge>
          ) : (
            <Badge tone="warning">Sem perfil</Badge>
          )}
        </div>
      </td>
      <td className="px-3 py-3">
        <StatusBadge domain="account" value={rowItem.status} />
      </td>
      <td className="px-3 py-3">{rowItem.phone || '—'}</td>
      <td className="px-3 py-3">{formatRegisteredAt(rowItem.created_at)}</td>
    </DataRow>
  )
}

export default TableRow
