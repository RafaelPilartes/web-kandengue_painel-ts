import React from 'react'
import { Eye } from 'lucide-react'
import { rideChargeOnScreen } from '@/helpers/fareReview'
import type { RideInterface } from '../../interfaces/IRide'
import { ActionsMenu } from '../ActionsMenu'
import { DataRow } from '@/components/list/DataTable'
import { Avatar } from '@/components/ui/avatar'
import { StatusBadge } from '@/components/ui/status-badge'
import { formatKwanza } from '@/utils/number'

interface TableRowProps {
  rowItem: RideInterface
  openPageViewRow?: (id: string) => void
}

/** Request date and time in the Angolan locale; "—" when the document has none. */
function formatRequestedAt(value: unknown): string {
  if (!value) return '—'
  const date =
    typeof (value as { toDate?: unknown }).toDate === 'function'
      ? (value as { toDate: () => Date }).toDate()
      : new Date(value as string | number | Date)
  if (Number.isNaN(date.getTime())) return '—'
  return `${date.toLocaleDateString('pt-AO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  })} ${date.toLocaleTimeString('pt-AO', { hour: '2-digit', minute: '2-digit' })}`
}

const TableRow: React.FC<TableRowProps> = ({
  rowItem,
  openPageViewRow
}) => {
  const charge = rideChargeOnScreen(rowItem)

  const passenger = rowItem.user?.name || '—'
  const driver = rowItem.driver?.name || 'Sem motorista'
  const route = `${rowItem.pickup?.name || '—'} → ${rowItem.dropoff?.name || '—'}`

  return (
    <DataRow
      onOpen={() => openPageViewRow?.(rowItem.id as string)}
      label={`Abrir a corrida de ${passenger}`}
    >
      <td className="px-3 py-3">
        <div
          className="flex flex-row items-center justify-start gap-3"
          title={`Código: ${rowItem.id}`}
        >
          <Avatar src={rowItem.user?.photo} alt={rowItem.user?.name} size="sm" />
          {/*
            ⚠️ The phone left this row on 2026-10-24: the API stopped writing
            `user.phone` on the ride, and the number lives in
            `rides/{id}/private/contacts`. In a table row that cost one read
            per listed ride; the number is in the detail, which loads it.
          */}
          <div className="flex min-w-0 flex-col items-start">
            <span className="text-sm font-semibold text-dark dark:text-light">
              {passenger}
            </span>
            <span
              className={
                rowItem.driver
                  ? 'text-xs text-gray-500 dark:text-gray-400'
                  : 'text-xs text-gray-400 dark:text-gray-500'
              }
            >
              {rowItem.driver ? `Motorista: ${driver}` : driver}
            </span>
          </div>
        </div>
      </td>
      <td className="px-3 py-3">
        <StatusBadge domain="ride" value={rowItem.status} />
      </td>
      <td className="px-3 py-3 whitespace-nowrap">
        {/*
          ⚠️ The `fare` only exists after the close; a ride in progress used
          to show 0 AOA. See `rideChargeOnScreen`.
        */}
        <p className="font-medium text-dark dark:text-light">
          {formatKwanza(charge.total)}
        </p>
        {charge.provisional && (
          <p className="text-xs text-gray-500 dark:text-gray-400">a confirmar</p>
        )}
      </td>
      <td className="px-3 py-3">{formatRequestedAt(rowItem.created_at)}</td>
      <td className="px-3 py-3">
        <span className="block max-w-[18rem] truncate" title={route}>
          {route}
        </span>
      </td>
      <td className="px-3 py-3">
        <ActionsMenu
          actions={[
            {
              icon: <Eye size={16} />,
              label: 'Ver detalhes',
              onClick: () => openPageViewRow?.(rowItem.id as string)
            }
          ]}
        />
      </td>
    </DataRow>
  )
}

export default TableRow
