import { ActionsMenu } from '@/components/ActionsMenu'
import { DataRow } from '@/components/list/DataTable'
import { Avatar } from '@/components/ui/avatar'
import { StatusBadge } from '@/components/ui/status-badge'
import type { WalletInterface } from '@/interfaces/IWallet'
import { formatKwanza } from '@/utils/number'
import { Eye, Lock, Unlock, Wallet } from 'lucide-react'

interface TableRowWalletProps {
  rowItem: WalletInterface
  openPageViewTransactionsRow?: (item: WalletInterface) => void
  openPageViewWalletRow?: (item: WalletInterface) => void
  handleToggleStatus: (
    item: WalletInterface,
    nextStatus: 'active' | 'inactive'
  ) => void
}

export default function TableRowWallet({
  rowItem,
  openPageViewTransactionsRow,
  openPageViewWalletRow,
  handleToggleStatus
}: TableRowWalletProps) {
  const isActive = rowItem.status === 'active'

  return (
    <DataRow
      onOpen={() => openPageViewWalletRow?.(rowItem)}
      label={`Abrir a carteira de ${rowItem.user?.name ?? 'motorista'}`}
    >
      <td className="px-3 py-3">
        <div className="flex flex-row items-center justify-start gap-3">
          <Avatar src={rowItem.user?.photo} alt={rowItem.user?.name} size="sm" />
          <div
            className="flex min-w-0 flex-col items-start"
            title={`Código da carteira: ${rowItem.id}`}
          >
            <span className="text-sm font-semibold text-dark dark:text-light">
              {rowItem.user?.name ?? '—'}
            </span>
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {rowItem.user?.email}
            </span>
          </div>
        </div>
      </td>
      <td className="px-3 py-3">{rowItem.user?.phone || '—'}</td>
      <td
        className={`whitespace-nowrap px-3 py-3 text-right font-bold tabular-nums ${
          rowItem.balance < 0
            ? 'text-primary-300 dark:text-primary-100'
            : 'text-dark dark:text-light'
        }`}
      >
        {formatKwanza(rowItem.balance)}
      </td>
      <td className="px-3 py-3">
        <StatusBadge domain="wallet" value={rowItem.status} />
      </td>

      <td className="px-3 py-3">
        <ActionsMenu
          actions={[
            {
              icon: <Wallet size={16} />,
              label: 'Ver transacções',
              onClick: () => openPageViewTransactionsRow?.(rowItem)
            },
            {
              icon: <Eye size={16} />,
              label: 'Ver detalhes',
              onClick: () => openPageViewWalletRow?.(rowItem)
            },
            {
              // Nothing is deleted: red and the closed padlock only apply to
              // deactivating. Reactivating is a neutral action.
              icon: isActive ? <Lock size={16} /> : <Unlock size={16} />,
              label: isActive ? 'Desactivar' : 'Reactivar',
              onClick: () =>
                handleToggleStatus(rowItem, isActive ? 'inactive' : 'active'),
              className: isActive
                ? 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900'
                : undefined
            }
          ]}
        />
      </td>
    </DataRow>
  )
}
