import { AppModal } from '@/components/modal/AppModal'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { WalletStatement } from '@/components/wallet/WalletStatement'

// ViewModel
import {
  useTransactionsList,
  useTransactionsCount
} from '@/viewModels/TransactionViewModel'

// Types
import type { modalViewType } from '@/types/modal'

// Utils
import type { WalletInterface } from '@/interfaces/IWallet'
import { ListFooter } from '@/components/ListFooter'

interface ModalViewTransactionsProps extends modalViewType<WalletInterface> {}

const SKELETON_ROWS = 4

export function ModalViewTransactions({
  modalViewRowIsOpen,
  setModalViewRowIsOpen,
  baseInfo
}: ModalViewTransactionsProps) {
  const filters = { wallet_id: baseInfo?.id }
  const list = useTransactionsList({
    filters,
    enabled: modalViewRowIsOpen && !!baseInfo?.id
  })
  const { data: count } = useTransactionsCount(
    filters,
    modalViewRowIsOpen && !!baseInfo?.id
  )
  const transactions = list.items
  const isLoading = list.isLoading

  // Modal
  function closeModal() {
    setModalViewRowIsOpen(false)
  }

  return (
    <AppModal
      variant="drawer"
      size="lg"
      isOpen={modalViewRowIsOpen}
      onClose={closeModal}
      title={
        baseInfo?.user?.name
          ? `Extracto da carteira de ${baseInfo.user.name}`
          : 'Extracto da carteira'
      }
      description="Os movimentos mais recentes primeiro, com o saldo depois de cada um."
      footer={
        <Button variant="secondary" onClick={closeModal}>
          Fechar
        </Button>
      }
    >
      {isLoading ? (
        <div aria-busy="true" aria-label="A carregar movimentos" className="flex flex-col gap-3">
          {Array.from({ length: SKELETON_ROWS }, (_, row) => (
            <div
              key={row}
              className="h-10 w-full animate-pulse rounded bg-gray-200 dark:bg-gray-700"
            />
          ))}
        </div>
      ) : list.error && transactions.length === 0 ? (
        <EmptyState
          variant="error"
          compact
          title="Não foi possível ler os movimentos"
          description="Verifique a ligação e tente de novo."
          onRetry={() => void list.refetch()}
        />
      ) : (
        <div className="flex w-full flex-col gap-4">
          {/* `WalletStatement` takes the same loaded transactions; the saldo
              depois column is exact for the pages already loaded. */}
          <WalletStatement
            transactions={transactions}
            balance={baseInfo?.balance}
          />
          <ListFooter
            count={count}
            searching={false}
            hasMore={!!list.hasNextPage}
            loadingMore={list.isFetchingNextPage}
            loadError={!!list.error && transactions.length > 0}
            onLoadMore={() => list.fetchNextPage()}
          />
        </div>
      )}
    </AppModal>
  )
}
