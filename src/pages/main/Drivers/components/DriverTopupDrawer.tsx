import { AppModal } from '@/components/modal/AppModal'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/ui/status-badge'
import { MediaGallery } from '@/components/review/MediaGallery'
import { formatDateTimeFromFirestore } from '@/utils/date'
import { formatKwanza } from '@/utils/number'
import { getWalletTopupMethodTypeLabel } from '@/utils/gettersLabels'
import type { WalletTopupRequestInterface } from '@/interfaces/IWalletTopupRequest'
import { Facts } from './Facts'

/** Read-only detail of one top-up of a driver (the reason lives here, not in the list). */
export function DriverTopupDrawer({
  topup,
  onClose
}: {
  topup: WalletTopupRequestInterface
  onClose: () => void
}) {
  const createdAt = formatDateTimeFromFirestore(topup.created_at)
  // For a rejected top-up this is the reason the admin wrote; for a failed
  // one, what Unitel returned.
  const reason = topup.rejected_reason ?? topup.failure_message

  return (
    <AppModal
      isOpen
      onClose={onClose}
      variant="drawer"
      size="md"
      title="Detalhes do carregamento"
      footer={
        <Button variant="secondary" onClick={onClose}>
          Fechar
        </Button>
      }
    >
      <div className="flex flex-col gap-6">
        <div>
          <StatusBadge domain="walletTopup" value={topup.status} />
        </div>
        <Facts
          items={[
            ['Valor', <span className="font-semibold">{formatKwanza(topup.amount)}</span>],
            ['Método', getWalletTopupMethodTypeLabel(topup.method)],
            ['Pedido em', `${createdAt.date} às ${createdAt.time}`],
            ['Motivo', reason ?? '—']
          ]}
        />
        {topup.proof_url && (
          <MediaGallery
            size="lg"
            items={[{ url: topup.proof_url, label: 'Comprovativo' }]}
          />
        )}
      </div>
    </AppModal>
  )
}
