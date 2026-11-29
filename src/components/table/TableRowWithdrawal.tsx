import { Landmark } from 'lucide-react'
import type { WithdrawalRequestEntity } from '@/core/entities/Promotion'
import { DataRow } from '@/components/list/DataTable'
import { StatusBadge } from '@/components/ui/status-badge'
import { PersonName } from '@/components/ui/entity-name'
import { formatKwanza } from '@/utils/number'
import { formatDateTimePtAo } from '@/utils/formatDateTime'

interface TableRowWithdrawalProps {
  rowItem: WithdrawalRequestEntity
  onView: (id: string) => void
}

export function TableRowWithdrawal({ rowItem, onView }: TableRowWithdrawalProps) {
  return (
    <DataRow
      onOpen={() => onView(rowItem.id)}
      label={`Abrir o saque de ${formatKwanza(rowItem.total_amount)}`}
    >
      <td className="px-3 py-3 whitespace-nowrap">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 flex-none items-center justify-center rounded-lg bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-300"
          >
            <Landmark size={18} />
          </span>
          <span className="text-sm font-semibold text-dark dark:text-light">
            {formatKwanza(rowItem.total_amount)}
          </span>
        </div>
      </td>
      <td className="px-3 py-3 font-semibold text-dark dark:text-light">
        <PersonName collections={['users', 'drivers']} id={rowItem.user_id} />
      </td>
      <td className="px-3 py-3">{rowItem.payment_details.bank_name || '—'}</td>
      <td className="px-3 py-3">
        <StatusBadge domain="withdrawal" value={rowItem.status} />
      </td>
      <td className="px-3 py-3 whitespace-nowrap text-xs">
        {formatDateTimePtAo(rowItem.created_at)}
      </td>
    </DataRow>
  )
}
