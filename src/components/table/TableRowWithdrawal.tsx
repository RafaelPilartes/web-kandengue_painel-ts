import { Eye } from 'lucide-react'
import type { WithdrawalRequestEntity } from '@/core/entities/Promotion'
import { ActionsMenu } from '@/components/ActionsMenu'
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
    <tr className="transition-colors">
      <td className="px-3 py-3 font-semibold text-dark dark:text-light">
        <PersonName collections={['users', 'drivers']} id={rowItem.user_id} />
      </td>
      <td className="px-3 py-3 whitespace-nowrap font-semibold">
        {formatKwanza(rowItem.total_amount)}
      </td>
      <td className="px-3 py-3">{rowItem.payment_details.bank_name || '—'}</td>
      <td className="px-3 py-3 whitespace-nowrap text-xs">
        {formatDateTimePtAo(rowItem.created_at)}
      </td>
      <td className="px-3 py-3">
        <StatusBadge domain="withdrawal" value={rowItem.status} />
      </td>
      <td className="px-3 py-3">
        <ActionsMenu
          actions={[
            {
              icon: <Eye size={16} />,
              label: 'Ver detalhes',
              onClick: () => onView(rowItem.id)
            }
          ]}
        />
      </td>
    </tr>
  )
}
