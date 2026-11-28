import React from 'react'
import { Eye, Pencil, Trash2 } from 'lucide-react'
import type { DriverInterface } from '../../interfaces/IDriver'
import { ActionsMenu } from '../ActionsMenu'
import { Avatar } from '@/components/ui/avatar'
import { StatusBadge } from '@/components/ui/status-badge'

interface TableRowProps {
  rowItem: DriverInterface
  openPageViewRow?: (id: string) => void
  handleDeleteRow: (action: DriverInterface) => void
  openModalEditRow: (action: DriverInterface) => void
}

/** Registration date in the Angolan locale; "—" when the document has none. */
function formatRegisteredAt(value: unknown): string {
  if (!value) return '—'
  const date =
    typeof (value as { toDate?: unknown }).toDate === 'function'
      ? (value as { toDate: () => Date }).toDate()
      : new Date(value as string | number | Date)
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString('pt-AO', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      })
}

const TableRow: React.FC<TableRowProps> = ({
  rowItem,
  openPageViewRow,
  openModalEditRow,
  handleDeleteRow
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
        <StatusBadge domain="online" value={!!rowItem.is_online} />
      </td>
      <td className="px-3 py-3">
        <StatusBadge domain="account" value={rowItem.status} />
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
