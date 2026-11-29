import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'

import { Avatar } from '@/components/ui/avatar'
import { CopyField } from '@/components/CopyField'
import { StatusBadge } from '@/components/ui/status-badge'
import { ReviewDrawer } from '@/components/review/ReviewDrawer'
import type { MediaItem } from '@/components/review/MediaGallery'
import type { ReviewDecision } from '@/components/review/ReviewDecisionBar'
import { TOPUP_REJECTION_PRESETS } from '@/constants/reviewReasons'
import { routsNameMain } from '@/constants/routsName'
import { firebaseCollections } from '@/constants/firebaseCollections'
import { adminUseCase } from '@/domain/usecases/adminUseCase'
import type { DriverEntity } from '@/core/entities/Driver'
import type { WalletInterface } from '@/interfaces/IWallet'
import type { WalletTopupRequestInterface } from '@/interfaces/IWalletTopupRequest'
import { useWalletsActions } from '@/viewModels/WalletViewModel'
import { formatDateTimeFromFirestore } from '@/utils/date'
import { getWalletTopupMethodTypeLabel } from '@/utils/gettersLabels'
import { formatKwanza } from '@/utils/number'

const dt = 'mb-1 text-sm text-gray-500 dark:text-gray-400'
const dd = 'text-dark dark:text-light'

/**
 * Detail of a manual top-up request: the proof first (large, so the amount,
 * date and IBAN can be read), then the data, then the decision. The writes
 * are the page's own handlers; this component only presents them.
 */
export function TopupReviewDrawer({
  item,
  driver,
  driverName,
  onClose,
  onApprove,
  onReject,
  isPending = false,
  readOnly = false
}: {
  item: WalletTopupRequestInterface
  /** Already resolved by the page; the wallet's user is the fallback. */
  driver?: Pick<DriverEntity, 'name' | 'photo' | 'phone'>
  driverName: string
  onClose: () => void
  /** Resolve `true` when the write went through, so the drawer can close. */
  onApprove?: (item: WalletTopupRequestInterface) => Promise<boolean>
  onReject?: (item: WalletTopupRequestInterface, reason: string) => Promise<boolean>
  isPending?: boolean
  /** Presentation only (driver detail, financial statement): no decision is offered. */
  readOnly?: boolean
}) {
  const { fetchWalletById } = useWalletsActions()
  const [wallet, setWallet] = useState<WalletInterface | null>(null)
  const [isLoadingWallet, setIsLoadingWallet] = useState(true)

  useEffect(() => {
    let cancelled = false
    setIsLoadingWallet(true)
    fetchWalletById(item.wallet_id)
      .then(found => {
        if (!cancelled) setWallet(found ?? null)
      })
      .catch(error => console.error(error))
      .finally(() => {
        if (!cancelled) setIsLoadingWallet(false)
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id])

  /*
   * `reviewed_by` is the admin's DOCUMENT ID (`adm-…`), written by the API on
   * both review routes. One document read, not the whole `admins` collection.
   */
  const reviewerId =
    typeof item.reviewed_by === 'string' && item.reviewed_by ? item.reviewed_by : null
  const { data: reviewer, isLoading: isLoadingReviewer } = useQuery({
    queryKey: [firebaseCollections.admins.root, 'by-id', reviewerId],
    queryFn: () => adminUseCase.executeGetById(reviewerId as string),
    enabled: !!reviewerId,
    staleTime: 1000 * 60 * 5
  })
  // Without the admin document (deleted, say) the id still beats "N/A".
  const reviewerLabel = reviewerId
    ? (reviewer?.name ?? reviewer?.email ?? (isLoadingReviewer ? 'A carregar…' : reviewerId))
    : '—'

  const decided = item.status === 'approved' || item.status === 'rejected'
  // A Unitel Money request closes through its own callback and the API
  // refuses both actions, so no decision is offered.
  const isUnitelPending = item.status === 'pending' && item.method === 'unitel_money'
  const canReview =
    !readOnly && !!onApprove && !!onReject && item.status === 'pending' && !isUnitelPending

  const media: MediaItem[] = item.proof_url
    ? [{ url: item.proof_url, label: 'Comprovativo' }]
    : []

  const decision: ReviewDecision | undefined = canReview
    ? {
        approveLabel: 'Aprovar carregamento',
        rejectLabel: 'Rejeitar carregamento',
        approveConfirm: {
          title: `Aprovar o carregamento de ${formatKwanza(item.amount)} de ${driverName}?`,
          description:
            'O valor é creditado na carteira do motorista. Depois de aprovado, não se pode reverter.'
        },
        rejectConfirm: {
          title: `Rejeitar o carregamento de ${formatKwanza(item.amount)} de ${driverName}?`,
          description:
            'O pedido fica rejeitado e o valor não é creditado. Depois de rejeitado, não se pode reverter.'
        },
        reasonHint: 'É isto que o motorista lê na app.',
        presets: TOPUP_REJECTION_PRESETS,
        onApprove: async () => {
          if (await onApprove?.(item)) onClose()
        },
        onReject: async reason => {
          if (await onReject?.(item, reason)) onClose()
        },
        isPending
      }
    : undefined

  const person = driver
    ? { name: driver.name, photo: driver.photo, detail: driver.phone, id: item.user_id }
    : wallet?.user
      ? {
          name: wallet.user.name,
          photo: wallet.user.photo,
          detail: wallet.user.email,
          id: item.user_id
        }
      : null

  return (
    <ReviewDrawer
      isOpen
      onClose={onClose}
      title={`Carregamento de ${formatKwanza(item.amount)}`}
      status={<StatusBadge domain="walletTopup" value={item.status} />}
      media={media}
      mediaSize="lg"
      previousRejection={
        item.status === 'rejected' && item.rejected_reason
          ? { reason: item.rejected_reason }
          : undefined
      }
      decision={decision}
    >
      <div className="flex flex-col gap-6">
        {isUnitelPending && !readOnly && (
          <p className="rounded-lg bg-gray-100 p-3 text-sm text-gray-600 dark:bg-gray-800 dark:text-gray-300">
            Pagamento Unitel Money: fecha sozinho quando a Unitel confirmar.
          </p>
        )}

        {media.length === 0 && (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Este pedido não tem comprovativo.
          </p>
        )}

        <section aria-label="Motorista">
          <h3 className={dt}>Motorista</h3>
          {isLoadingWallet && !person ? (
            <div
              aria-busy="true"
              aria-label="A carregar o motorista"
              className="h-10 w-48 animate-pulse rounded bg-gray-200 dark:bg-gray-700"
            />
          ) : person ? (
            <div className="flex flex-row items-center gap-3">
              <Avatar src={person.photo} alt={person.name} size="base" />
              <div className="flex min-w-0 flex-col">
                <Link
                  to={`${routsNameMain.users.drivers.viewStr}${person.id}`}
                  className="text-sm font-semibold text-dark hover:underline dark:text-light"
                >
                  {person.name}
                </Link>
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  {person.detail}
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
              {typeof item.amount === 'number' ? formatKwanza(item.amount) : '—'}
            </dd>
          </div>
          <div>
            <dt className={dt}>Método de pagamento</dt>
            <dd className={dd}>
              {item.method ? getWalletTopupMethodTypeLabel(item.method) : '—'}
            </dd>
          </div>
          <div>
            <dt className={dt}>Pedido em</dt>
            <dd className={dd}>
              {item.created_at
                ? (() => {
                    const at = formatDateTimeFromFirestore(item.created_at as any)
                    return `${at.date} às ${at.time}`
                  })()
                : '—'}
            </dd>
          </div>
          {item.status === 'failed' && item.failure_message && (
            <div className="sm:col-span-2">
              <dt className={dt}>Motivo</dt>
              <dd className={dd}>{item.failure_message}</dd>
            </div>
          )}
          {decided && item.reviewed_by && (
            <>
              <div>
                <dt className={dt}>Decidido por</dt>
                <dd className={dd}>{reviewerLabel}</dd>
              </div>
              <div>
                <dt className={dt}>Decidido em</dt>
                <dd className={dd}>
                  {item.updated_at
                    ? (() => {
                        const at = formatDateTimeFromFirestore(item.updated_at as any)
                        return `${at.date} às ${at.time}`
                      })()
                    : '—'}
                </dd>
              </div>
            </>
          )}
        </dl>

        {/* The ids stay available to copy, never as the main text. */}
        <section
          aria-label="Códigos"
          className="grid grid-cols-1 gap-4 border-t border-gray-200 pt-4 dark:border-gray-700 sm:grid-cols-2"
        >
          <div>
            <p className={dt}>Código do pedido</p>
            {item.id ? <CopyField value={item.id} /> : <span>—</span>}
          </div>
          <div>
            <p className={dt}>Código da carteira</p>
            {item.wallet_id ? <CopyField value={item.wallet_id} /> : <span>—</span>}
          </div>
        </section>
      </div>
    </ReviewDrawer>
  )
}
