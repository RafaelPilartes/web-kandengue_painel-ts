import { AppModal } from '@/components/modal/AppModal'
// src/components/modals/ModalViewTransactions.tsx
import { BeatLoader } from 'react-spinners'

// ViewModel
import {
  useTransactionsList,
  useTransactionsCount
} from '@/viewModels/TransactionViewModel'

// Styles

// Types
import type { modalViewType } from '@/types/modal'

// Utils
import type { WalletInterface } from '@/interfaces/IWallet'
import { getTransactionTypeLabel } from '@/utils/gettersLabels'
import { BadgeSimple } from '@/components/badge/BadgeSimple'
import { formatDateTimeFromFirestore } from '@/utils/date'
import { ListFooter } from '@/components/ListFooter'

interface ModalViewTransactionsProps extends modalViewType<WalletInterface> {}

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
      size="md"
      isOpen={modalViewRowIsOpen}
      onClose={closeModal}
      title="Transações da Carteira"
    >
          {/* Body */}
          <div className="w-full p-6 max-h-[70vh] overflow-y-auto">
            {isLoading ? (
              <div className="flex flex-row items-center gap-3 text-light">
                <BeatLoader color="white" size={10} />
                <span>Carregando transações...</span>
              </div>
            ) : list.error ? (
              <p className="text-light">Erro ao buscar transações.</p>
            ) : transactions.length === 0 ? (
              <p className="text-light">Nenhuma transação encontrada.</p>
            ) : (
              <div className="w-full flex flex-col gap-6">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="text-gray-400 border-b border-gray-700">
                      <th className="py-2 px-3">ID</th>
                      <th className="py-2 px-3">Tipo</th>
                      <th className="py-2 px-3">Valor</th>
                      <th className="py-2 px-3">Descrição</th>
                      <th className="py-2 px-3">Data</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.map(rowItem => (
                      <tr
                        key={rowItem.id}
                        className="border-b border-gray-700 text-gray-200"
                      >
                        <td className="py-2 px-3">{rowItem.id}</td>
                        <td
                          className={`py-2 px-3 font-medium ${
                            rowItem.type === 'credit'
                              ? 'text-green-400'
                              : 'text-red-400'
                          }`}
                        >
                          <BadgeSimple
                            color={rowItem.type === 'credit' ? 'green' : 'red'}
                            label={getTransactionTypeLabel(rowItem.type)}
                          />
                        </td>
                        <td className="py-2 px-3">{rowItem.amount}</td>
                        <td className="py-2 px-3">{rowItem.description}</td>
                        <td className="py-2 px-3">
                          {
                            formatDateTimeFromFirestore(
                              rowItem.created_at as any
                            ).date
                          }
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="text-dark dark:text-light">
                  <ListFooter
                    count={count}
                    searching={false}
                    hasMore={!!list.hasNextPage}
                    loadingMore={list.isFetchingNextPage}
                    onLoadMore={() => list.fetchNextPage()}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="w-full py-4 px-5 border-t border-gray-600 flex justify-end">
            <button
              onClick={closeModal}
              className="text-white bg-blue-700 hover:bg-blue-800 focus:ring-2 focus:outline-none focus:ring-blue-300 font-medium rounded-lg text-sm px-5 py-2.5"
            >
              Fechar
            </button>
          </div>
    </AppModal>
  )
}
