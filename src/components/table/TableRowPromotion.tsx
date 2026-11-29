import { Eye, Power } from 'lucide-react'
import type { PromotionEntity } from '@/core/entities/Promotion'
import { ActionsMenu } from '@/components/ActionsMenu'
import { DataRow } from '@/components/list/DataTable'
import { StatusBadge } from '@/components/ui/status-badge'
import { formatDatePtAo } from '@/utils/formatDateTime'
import {
  formatPromotionValue,
  promotionStatusKey
} from '@/pages/main/Promotions/promotionStatus'

interface TableRowPromotionProps {
  rowItem: PromotionEntity
  onView: (code: string) => void
  onToggle: (item: PromotionEntity) => void
}

export function TableRowPromotion({
  rowItem,
  onView,
  onToggle
}: TableRowPromotionProps) {
  const usage =
    rowItem.usage_limit_total !== undefined
      ? `${rowItem.used_count_approx} de ${rowItem.usage_limit_total}`
      : `${rowItem.used_count_approx}`

  return (
    <DataRow onOpen={() => onView(rowItem.code)} label={`Abrir a promoção ${rowItem.code}`}>
      <td className="px-3 py-3 font-mono font-semibold text-dark dark:text-light">
        {rowItem.code}
      </td>
      <td className="px-3 py-3 whitespace-nowrap">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-dark dark:text-light">
            {formatPromotionValue(rowItem)}
          </span>
          <StatusBadge domain="promotionType" value={rowItem.type} />
        </div>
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
    </DataRow>
  )
}
