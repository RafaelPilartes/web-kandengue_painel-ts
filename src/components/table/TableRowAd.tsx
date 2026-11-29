import { DataRow } from '@/components/list/DataTable'
import { StatusBadge } from '@/components/ui/status-badge'
import type { AdEntity } from '@/core/entities/Ad'
import {
  formatCount,
  formatCtr,
  formatPeriod
} from '@/pages/main/Ads/adFormat'

interface TableRowAdProps {
  rowItem: AdEntity
  onView: (id: string) => void
}

/**
 * One ad in the list: a summary, nothing editable. The card thumbnail is 2:1
 * like the card in the app; the name is the internal one, with the title the
 * passenger reads under it.
 */
export function TableRowAd({ rowItem, onView }: TableRowAdProps) {
  const { stats_total: stats } = rowItem
  return (
    <DataRow
      onOpen={() => onView(rowItem.id)}
      label={`Abrir o anúncio ${rowItem.internal_name}`}
    >
      <td className="px-3 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <img
            src={rowItem.card_image?.url}
            alt=""
            loading="lazy"
            className="aspect-[2/1] h-10 shrink-0 rounded-md bg-gray-200 object-cover dark:bg-gray-700"
          />
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-semibold text-dark dark:text-light">
              {rowItem.internal_name}
            </span>
            <span className="truncate text-xs text-gray-500 dark:text-gray-400">
              {rowItem.title}
            </span>
          </div>
        </div>
      </td>
      <td className="px-3 py-3 whitespace-nowrap">
        <StatusBadge domain="adType" value={rowItem.type} />
      </td>
      <td className="px-3 py-3">
        <StatusBadge domain="adStatus" value={rowItem.status} />
      </td>
      <td className="px-3 py-3 whitespace-nowrap text-xs">
        {formatPeriod(rowItem.start_at, rowItem.end_at)}
      </td>
      <td className="px-3 py-3 whitespace-nowrap tabular-nums">
        {rowItem.priority}
      </td>
      <td className="px-3 py-3 whitespace-nowrap tabular-nums">
        {formatCount(stats.views)}
      </td>
      <td className="px-3 py-3 whitespace-nowrap tabular-nums">
        {formatCtr(stats.clicks, stats.views)}
      </td>
    </DataRow>
  )
}
