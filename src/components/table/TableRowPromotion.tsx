import { Eye, Pencil, Power } from 'lucide-react'
import type { PromotionEntity } from '@/core/entities/Promotion'
import { ActionsMenu } from '@/components/ActionsMenu'
import { StatusBadge } from '@/components/ui/status-badge'
import { formatDatePtAo } from '@/utils/formatDateTime'
import {
  formatPromotionValue,
  promotionStatusKey
} from '@/pages/main/Promotions/promotionStatus'

interface TableRowPromotionProps {
  rowItem: PromotionEntity
  onView: (code: string) => void
  onEdit: (code: string) => void
  onToggle: (item: PromotionEntity) => void
}

export function TableRowPromotion({
  rowItem,
  onView,
  onEdit,
  onToggle
}: TableRowPromotionProps) {
  const usage =
    rowItem.usage_limit_total !== undefined
      ? `${rowItem.used_count_approx} de ${rowItem.usage_limit_total}`
      : `${rowItem.used_count_approx}`

  return (
    <tr className="transition-colors">
      <td className="px-3 py-3 font-mono font-semibold text-dark dark:text-light">
        {rowItem.code}
      </td>
      <td className="px-3 py-3">
        <StatusBadge domain="promotionType" value={rowItem.type} />
      </td>
      <td className="px-3 py-3 whitespace-nowrap">
        {formatPromotionValue(rowItem)}
      </td>
      <td className="px-3 py-3 whitespace-nowrap">{usage}</td>
      <td className="px-3 py-3 whitespace-nowrap text-xs">
        {formatDatePtAo(rowItem.valid_from)} → {formatDatePtAo(rowItem.valid_until)}
      </td>
      <td className="px-3 py-3">
        <StatusBadge domain="promotion" value={promotionStatusKey(rowItem)} />
      </td>
      <td className="px-3 py-3">
        <ActionsMenu
          actions={[
            {
              icon: <Eye size={16} />,
              label: 'Ver detalhes',
              onClick: () => onView(rowItem.code)
            },
            {
              icon: <Pencil size={16} />,
              label: 'Editar',
              onClick: () => onEdit(rowItem.code)
            },
            {
              icon: <Power size={16} />,
              label: rowItem.active ? 'Desactivar' : 'Activar',
              onClick: () => onToggle(rowItem),
              className: rowItem.active
                ? 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900'
                : undefined
            }
          ]}
        />
      </td>
    </tr>
  )
}
