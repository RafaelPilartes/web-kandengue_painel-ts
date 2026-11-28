import React from 'react'
import { Trash2 } from 'lucide-react'
import { StatusBadge } from '@/components/ui/status-badge'
import type { NotificationInterface } from '../../interfaces/INotification'
import { ActionsMenu } from '../ActionsMenu'
import { formatDateTimeFromFirestore } from '@/utils/date'

interface TableRowProps {
  rowItem: NotificationInterface
  handleDeleteRow: (item: NotificationInterface) => void
}

const TableRow: React.FC<TableRowProps> = ({ rowItem, handleDeleteRow }) => {
  const sentAt = formatDateTimeFromFirestore(rowItem.created_at as any)
  return (
    <tr className="transition-colors">
      <td className="px-3 py-3 font-semibold text-dark dark:text-light">
        {rowItem.title}
      </td>
      <td className="px-3 py-3">
        <p className="line-clamp-2 max-w-md">{rowItem.message}</p>
      </td>
      <td className="px-3 py-3">
        <StatusBadge domain="notificationType" value={rowItem.type} />
      </td>
      <td className="px-3 py-3">
        <StatusBadge domain="notificationCategory" value={rowItem.category} />
      </td>
      <td className="px-3 py-3">
        <p>{sentAt.date}</p>
        <p className="text-xs text-gray-500 dark:text-gray-400">{sentAt.time}</p>
      </td>
      <td className="px-3 py-3">
        <ActionsMenu
          actions={[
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
