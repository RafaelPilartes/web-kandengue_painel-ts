// Lib
import { AppModal } from '@/components/modal/AppModal'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/ui/status-badge'

// Types
import type { modalViewType } from '@/types/modal'

// Interfaces
import type { WalletInterface } from '@/interfaces/IWallet'
import { formatKwanza } from '@/utils/number'

interface ModalViewWalletProps extends modalViewType<WalletInterface> {}

const CURRENCY_LABELS: Record<string, string> = {
  AOA: 'Kwanza (AOA)',
  USD: 'Dólar (USD)'
}

export function ModalViewWallet({
  modalViewRowIsOpen,
  setModalViewRowIsOpen,
  baseInfo
}: ModalViewWalletProps) {
  function closeModal() {
    setModalViewRowIsOpen(false)
  }

  return (
    <AppModal
      variant="drawer"
      size="md"
      isOpen={modalViewRowIsOpen}
      onClose={closeModal}
      title="Detalhes da carteira"
      footer={
        <Button variant="secondary" onClick={closeModal}>
          Fechar
        </Button>
      }
    >
      <div className="flex flex-row items-center justify-start gap-4">
        <Avatar src={baseInfo.user?.photo} alt={baseInfo.user?.name} size="md" />
        <div className="flex min-w-0 flex-col text-dark dark:text-light">
          <span className="truncate text-lg font-semibold">
            {baseInfo.user?.name}
          </span>
          <span className="truncate text-xs text-gray-500 dark:text-gray-400">
            {baseInfo.user?.email}
          </span>
        </div>
      </div>

      {/* A term/value pair is a `<dl>`, so a screen reader links the two. */}
      <dl className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-3">
        <div>
          <dt className="mb-1 text-sm text-gray-500 dark:text-gray-400">Saldo</dt>
          <dd className="text-lg font-bold tabular-nums text-dark dark:text-light">
            {formatKwanza(baseInfo.balance)}
          </dd>
        </div>
        <div>
          <dt className="mb-1 text-sm text-gray-500 dark:text-gray-400">Estado</dt>
          <dd>
            <StatusBadge domain="wallet" value={baseInfo.status} />
          </dd>
        </div>
        <div>
          <dt className="mb-1 text-sm text-gray-500 dark:text-gray-400">Moeda</dt>
          <dd className="text-dark dark:text-light">
            {CURRENCY_LABELS[baseInfo.currency] ?? baseInfo.currency ?? '—'}
          </dd>
        </div>
      </dl>
    </AppModal>
  )
}
