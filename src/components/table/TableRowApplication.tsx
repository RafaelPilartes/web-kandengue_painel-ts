import React from 'react'
import { Eye, Trash2 } from 'lucide-react'
import type { ApplicationInterface } from '../../interfaces/IApplication'
import { ActionsMenu } from '../ActionsMenu'
import { DataRow } from '@/components/list/DataTable'
import { Avatar } from '@/components/ui/avatar'
import { StatusBadge } from '@/components/ui/status-badge'
import { formatRegisteredAt } from '@/utils/registeredAt'

interface TableRowProps {
  rowItem: ApplicationInterface
  openPageViewRow?: (id: string) => void
  handleDeleteRow: (item: ApplicationInterface) => void
}

const TableRow: React.FC<TableRowProps> = ({
  rowItem,
  openPageViewRow,
  handleDeleteRow
}) => {
  const fullName = `${rowItem.first_name} ${rowItem.last_name}`.trim()
  return (
    <DataRow
      onOpen={() => openPageViewRow?.(rowItem.id as string)}
      label={`Abrir candidatura de ${fullName}`}
    >
      <td className="px-3 py-3">
        <div className="flex flex-row items-center justify-start gap-3">
          <Avatar src={rowItem.photo} alt={fullName} size="sm" />
          <div className="flex min-w-0 flex-col items-start" title={`Código: ${rowItem.id}`}>
            <span className="text-sm font-semibold text-dark dark:text-light">
              {fullName}
            </span>
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {rowItem.email}
            </span>
          </div>
        </div>
      </td>
      <td className="px-3 py-3">{rowItem.phone || '—'}</td>
      <td className="px-3 py-3">
        <StatusBadge domain="application" value={rowItem.status} />
      </td>
      <td className="px-3 py-3">{formatRegisteredAt(rowItem.created_at)}</td>
      <td className="px-3 py-3">
        <ActionsMenu
          actions={[
            {
              icon: <Eye size={16} />,
              label: 'Ver detalhes',
              onClick: () => openPageViewRow?.(rowItem.id as string)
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
    </DataRow>
  )
}

export default TableRow
