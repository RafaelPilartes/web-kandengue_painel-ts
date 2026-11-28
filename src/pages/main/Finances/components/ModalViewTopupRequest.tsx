import { AppModal } from '@/components/modal/AppModal'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { CopyField } from '@/components/CopyField'
import { StatusBadge } from '@/components/ui/status-badge'
// Lib
import { ExternalLink } from 'lucide-react'

// Types
import type { modalViewType } from '@/types/modal'

// Interfaces
import { formatKwanza } from '@/utils/number'
import { getWalletTopupMethodTypeLabel } from '@/utils/gettersLabels'
import { formatDateTimeFromFirestore } from '@/utils/date'
import type { WalletTopupRequestInterface } from '@/interfaces/IWalletTopupRequest'
import { useWalletsActions } from '@/viewModels/WalletViewModel'
import { useQuery } from '@tanstack/react-query'
import { adminUseCase } from '@/domain/usecases/adminUseCase'
import { firebaseCollections } from '@/constants/firebaseCollections'
import { useEffect, useState } from 'react'
import type { WalletInterface } from '@/interfaces/IWallet'

export function ModalViewTopupRequest({
  modalViewRowIsOpen,
  setModalViewRowIsOpen,
  baseInfo
}: modalViewType<WalletTopupRequestInterface>) {
  const { fetchWalletById } = useWalletsActions()

  const [wallet, setWallet] = useState<WalletInterface | null>(null)
  const [isLoadingWallet, setIsLoadingWallet] = useState(true)

  /*
   * `reviewed_by` guarda o ID DO DOCUMENTO do admin (`adm-…`), que é o que a
   * API escreve nas duas rotas de revisão. Este modal lia `reviewed_by.name`
   * e `reviewed_by.email` como se fosse o objecto do admin: numa string
   * ambos dão `undefined` e o campo mostrava sempre "N/A". Compilava porque
   * o `modalViewType<T>` declara `baseInfo: T | any`, e o `any` ganha.
   *
   * Resolve-se o nome por uma leitura de um documento, e não pelo
   * `useAdminsViewModel`, que puxaria a colecção `admins` inteira para
   * mostrar um nome. Não se desnormaliza para o pedido: é escrito pelo
   * servidor e não deve guardar dados que envelhecem.
   */
  const reviewerId: string | null =
    typeof baseInfo?.reviewed_by === 'string' && baseInfo.reviewed_by
      ? baseInfo.reviewed_by
      : null

  const { data: reviewer, isLoading: isLoadingReviewer } = useQuery({
    queryKey: [firebaseCollections.admins.root, 'by-id', reviewerId],
    queryFn: () => adminUseCase.executeGetById(reviewerId as string),
    enabled: modalViewRowIsOpen && !!reviewerId,
    staleTime: 1000 * 60 * 5
  })

  // Sem o documento do admin (apagado, por exemplo) mostra-se o id: é
  // sempre melhor do que "N/A" — ainda dá para o procurar.
  const reviewerLabel = reviewerId
    ? (reviewer?.name ?? reviewer?.email ?? (isLoadingReviewer ? 'A carregar…' : reviewerId))
    : '—'

  // Função para carregar o wallet
  async function loadWallet() {
    try {
      setIsLoadingWallet(true)
      const wallet = await fetchWalletById(baseInfo.wallet_id)

      if (wallet) {
        setWallet(wallet)
      }
    } catch (error) {
      console.error(error)
    } finally {
      setIsLoadingWallet(false)
    }
  }

  // Carregar o wallet ao abrir o modal
  useEffect(() => {
    if (modalViewRowIsOpen && baseInfo) {
      loadWallet()
    }
  }, [modalViewRowIsOpen])

  // Função para fechar o modal
  function closeModal() {
    setModalViewRowIsOpen(false)
  }

  const reviewed =
    (baseInfo?.status === 'approved' || baseInfo?.status === 'rejected') &&
    baseInfo?.reviewed_by

  const dt = 'mb-1 text-sm text-gray-500 dark:text-gray-400'
  const dd = 'text-dark dark:text-light'

  return (
    <AppModal
      variant="drawer"
      size="md"
      isOpen={modalViewRowIsOpen}
      onClose={closeModal}
      title="Detalhes do carregamento"
      footer={
        <Button variant="secondary" onClick={closeModal}>
          Fechar
        </Button>
      }
    >
      <div className="flex flex-col gap-6">
        {/* Requester */}
        <section aria-label="Motorista">
          {isLoadingWallet ? (
            <div
              aria-busy="true"
              aria-label="A carregar o motorista"
              className="h-10 w-48 animate-pulse rounded bg-gray-200 dark:bg-gray-700"
            />
          ) : wallet?.user ? (
            <div className="flex flex-row items-center gap-3">
              <Avatar src={wallet.user.photo} alt={wallet.user.name} size="base" />
              <div className="flex min-w-0 flex-col">
                <span className="text-sm font-semibold text-dark dark:text-light">
                  {wallet.user.name}
                </span>
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  {wallet.user.email}
                </span>
              </div>
            </div>
          ) : (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Não foi possível identificar o motorista.
            </p>
          )}
        </section>

        <dl className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <dt className={dt}>Valor</dt>
            <dd className="text-2xl font-bold tabular-nums text-dark dark:text-light">
              {typeof baseInfo?.amount === 'number'
                ? formatKwanza(baseInfo.amount)
                : '—'}
            </dd>
          </div>
          <div>
            <dt className={dt}>Estado</dt>
            <dd>
              <StatusBadge domain="walletTopup" value={baseInfo?.status} />
            </dd>
          </div>
          <div>
            <dt className={dt}>Método de pagamento</dt>
            <dd className={dd}>
              {baseInfo?.method
                ? getWalletTopupMethodTypeLabel(baseInfo.method)
                : '—'}
            </dd>
          </div>
          <div>
            <dt className={dt}>Pedido em</dt>
            <dd className={dd}>
              {baseInfo?.created_at
                ? formatDateTimeFromFirestore(baseInfo.created_at as any).date
                : '—'}
            </dd>
          </div>
        </dl>

        {/* Proof */}
        {baseInfo?.proof_url && (
          <section aria-label="Comprovativo" className="flex flex-col gap-2">
            <h3 className={dt}>Comprovativo</h3>
            <div className="relative h-60 w-48 overflow-hidden rounded-lg border border-gray-300 dark:border-gray-600">
              <img
                src={baseInfo.proof_url}
                alt="Comprovativo de pagamento"
                className="h-full w-full object-contain"
              />
            </div>
            <a
              href={baseInfo.proof_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-fit items-center gap-2 text-sm text-primary-300 hover:underline dark:text-primary-100"
            >
              <ExternalLink size={16} aria-hidden="true" />
              Ver em tamanho real
            </a>
          </section>
        )}

        {/* Review */}
        {reviewed && (
          <section
            aria-label="Revisão"
            className="flex flex-col gap-4 rounded-lg bg-gray-100 p-4 dark:bg-gray-800/50"
          >
            <h3 className="text-base font-semibold text-dark dark:text-light">
              Revisão do pedido
            </h3>
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <dt className={dt}>Decidido por</dt>
                <dd className={dd}>{reviewerLabel}</dd>
              </div>
              <div>
                <dt className={dt}>Decidido em</dt>
                <dd className={dd}>
                  {baseInfo.updated_at
                    ? formatDateTimeFromFirestore(baseInfo.updated_at as any).date
                    : '—'}
                </dd>
              </div>
            </dl>
            {baseInfo.status === 'rejected' && baseInfo.rejected_reason && (
              <div>
                <p className={dt}>Motivo da rejeição</p>
                <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-dark dark:border-red-800/50 dark:bg-red-900/20 dark:text-light">
                  {baseInfo.rejected_reason}
                </p>
              </div>
            )}
          </section>
        )}

        {/* The ids stay available to copy, never as the main text. */}
        <section
          aria-label="Códigos"
          className="grid grid-cols-1 gap-4 border-t border-gray-200 pt-4 dark:border-gray-700 sm:grid-cols-2"
        >
          <div>
            <p className={dt}>Código do pedido</p>
            {baseInfo?.id ? <CopyField value={baseInfo.id} /> : <span>—</span>}
          </div>
          <div>
            <p className={dt}>Código da carteira</p>
            {baseInfo?.wallet_id ? (
              <CopyField value={baseInfo.wallet_id} />
            ) : (
              <span>—</span>
            )}
          </div>
        </section>
      </div>
    </AppModal>
  )
}
