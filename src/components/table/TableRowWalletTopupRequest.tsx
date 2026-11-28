import { ActionsMenu, type ActionItem } from '@/components/ActionsMenu'
import { Avatar } from '@/components/ui/avatar'
import { StatusBadge } from '@/components/ui/status-badge'
import type { DriverEntity } from '@/core/entities/Driver'
import type { WalletTopupRequestInterface } from '@/interfaces/IWalletTopupRequest'
import { formatDateTimeFromFirestore } from '@/utils/date'
import { getWalletTopupMethodTypeLabel } from '@/utils/gettersLabels'
import { formatKwanza } from '@/utils/number'
import { Check, Wallet, X } from 'lucide-react'

interface TableRowWalletTopupRequestProps {
  rowItem: WalletTopupRequestInterface
  /**
   * The request's driver, already resolved by the page. It may be missing
   * while loading, or for good — old requests whose driver was deleted.
   */
  driver?: DriverEntity
  openPageViewRow?: (item: WalletTopupRequestInterface) => void
  handleApprove: (item: WalletTopupRequestInterface) => void
  handleReject: (item: WalletTopupRequestInterface) => void
}

export default function TableRowWalletTopupRequest({
  rowItem,
  driver,
  openPageViewRow,
  handleApprove,
  handleReject
}: TableRowWalletTopupRequestProps) {
  const createdAt = formatDateTimeFromFirestore(rowItem.created_at)
  // Only manual requests are reviewed here. A Unitel Money one closes through
  // its own callback and the API refuses both actions, so the buttons are
  // hidden instead of letting the admin find out through an error.
  const canReview =
    rowItem.status === 'pending' && rowItem.method !== 'unitel_money'

  const actions: ActionItem[] = [
    {
      icon: <Wallet size={16} />,
      label: 'Ver detalhes',
      onClick: () => openPageViewRow?.(rowItem)
    },
    ...(canReview
      ? [
          {
            icon: <Check size={16} />,
            label: 'Aprovar',
            onClick: () => handleApprove(rowItem),
            className:
              'text-green-600 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-900'
          },
          {
            icon: <X size={16} />,
            label: 'Rejeitar',
            onClick: () => handleReject(rowItem),
            className:
              'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900'
          }
        ]
      : [])
  ]

  return (
    <tr className="transition-colors">
      {/* The driver is who the admin looks for, not the wallet id. The request
          and wallet ids stay in the details modal. */}
      <td className="px-3 py-3">
        <div className="flex flex-row items-center gap-3">
          <Avatar src={driver?.photo} alt={driver?.name} size="sm" />
          <div className="flex min-w-0 flex-col">
            <span className="text-sm font-semibold text-dark dark:text-light">
              {driver?.name ?? '—'}
            </span>
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {driver?.phone ?? '—'}
            </span>
          </div>
        </div>
      </td>

      <td className="whitespace-nowrap px-3 py-3 text-right font-bold tabular-nums text-dark dark:text-light">
        {formatKwanza(rowItem.amount)}
      </td>

      {/* Proof: the thumbnail is enough to decide whether to open it. */}
      <td className="px-3 py-3">
        {rowItem.proof_url ? (
          <a
            href={rowItem.proof_url}
            target="_blank"
            rel="noopener noreferrer"
            title="Abrir o comprovativo em tamanho real"
          >
            <img
              src={rowItem.proof_url}
              alt="Comprovativo de pagamento"
              loading="lazy"
              className="h-10 w-10 rounded border border-gray-200 object-cover hover:opacity-80 dark:border-gray-700"
            />
          </a>
        ) : (
          <span className="text-xs text-gray-400">Sem comprovativo</span>
        )}
      </td>

      <td className="whitespace-nowrap px-3 py-3">
        <div className="flex flex-col">
          <span>{createdAt.date}</span>
          <span className="text-xs text-gray-500 dark:text-gray-400">
            {createdAt.time}
          </span>
        </div>
      </td>

      <td className="px-3 py-3">
        <StatusBadge domain="walletTopup" value={rowItem.status} />
      </td>
      <td className="px-3 py-3">
        {rowItem.method ? getWalletTopupMethodTypeLabel(rowItem.method) : '—'}
      </td>

      <td className="px-3 py-3">
        <ActionsMenu actions={actions} />
      </td>
    </tr>
  )
}
