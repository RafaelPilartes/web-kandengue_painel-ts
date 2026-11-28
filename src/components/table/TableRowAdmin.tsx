import React from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import type { AdminInterface } from '../../interfaces/IAdmin'
import { getAdminRoleLabel } from '../../utils/gettersLabels'
import { ActionsMenu } from '../ActionsMenu'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { StatusBadge } from '@/components/ui/status-badge'
import { formatRegisteredAt } from '@/utils/registeredAt'
import type { AdminRow } from '@/modules/Api/rest/adminAccess.dao'

interface TableRowProps {
  rowItem: AdminInterface
  handleDeleteRow: (item: AdminInterface) => void
  openModalEditRow: (item: AdminInterface) => void
  /** Department and level come from the API directory, not the Firestore entity. */
  access?: AdminRow
  departmentName?: string
  /** The name of the admin's profile, looked up by the page. */
  profileName?: string
}

/*
 * There is no "Ver detalhes" entry on purpose: `/users/admins/view/:id` has no
 * route and led to the 404. It comes back when the admin detail screen exists.
 */
const TableRow: React.FC<TableRowProps> = ({
  rowItem,
  openModalEditRow,
  handleDeleteRow,
  access,
  departmentName,
  profileName
}) => {
  return (
    <tr className="transition-colors">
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
      <td className="px-3 py-3">{rowItem.phone || '—'}</td>
      <td className="px-3 py-3">
        {departmentName ?? getAdminRoleLabel(rowItem.role)}
      </td>
      <td className="px-3 py-3">
        {access?.is_direction ? (
          <Badge tone="brand">Direcção</Badge>
        ) : profileName ? (
          <Badge tone="neutral">{profileName}</Badge>
        ) : (
          <Badge tone="warning">Sem perfil</Badge>
        )}
      </td>
      <td className="px-3 py-3">
        <StatusBadge domain="account" value={rowItem.status} />
      </td>
      <td className="px-3 py-3">{formatRegisteredAt(rowItem.created_at)}</td>
      <td className="px-3 py-3">
        <ActionsMenu
          actions={[
            {
              icon: <Pencil size={16} />,
              label: 'Editar',
              onClick: () => openModalEditRow(rowItem)
            },
            {
              icon: <Trash2 size={16} />,
              label: 'Eliminar',
              onClick: () => handleDeleteRow(rowItem),
              className:
                'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900'
            }
          ]}
        />
      </td>
    </tr>
  )
}

export default TableRow
