import type { ReactNode } from 'react'
import { AppModal } from '@/components/modal/AppModal'
import { CopyField } from '@/components/CopyField'
import { StatusBadge } from '@/components/ui/status-badge'
import { formatDateTimeFromFirestore } from '@/utils/date'
import { formatKwanza } from '@/utils/number'
import { getWalletTopupMethodTypeLabel } from '@/utils/gettersLabels'
import type { RideEntity } from '@/core/entities/Ride'
import type { WalletTopupRequestEntity } from '@/core/entities/WalletTopupRequest'

const dt = 'mb-1 text-sm text-gray-500 dark:text-gray-400'
const dd = 'text-dark dark:text-light'

const fullDate = (value?: Date | null) => {
  if (!value) return '—'
  const at = formatDateTimeFromFirestore(value)
  return `${at.date} às ${at.time}`
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className={dt}>{label}</dt>
      <dd className={dd}>{children}</dd>
    </div>
  )
}

/** Read-only detail of a completed ride listed in the financial statement. */
export function RideMovementDrawer({
  ride,
  onClose
}: {
  ride: RideEntity
  onClose: () => void
}) {
  const payouts = ride.fare?.payouts
  return (
    <AppModal
      isOpen
      onClose={onClose}
      variant="drawer"
      size="md"
      title="Corrida concluída"
      description={fullDate(ride.completed_at)}
    >
      <div className="flex flex-col gap-6">
        <dl className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Passageiro">{ride.user?.name ?? '—'}</Field>
          <Field label="Motorista">{ride.driver?.name ?? '—'}</Field>
          <Field label="Origem">{ride.pickup?.name ?? '—'}</Field>
          <Field label="Destino">{ride.dropoff?.name ?? '—'}</Field>
          <Field label="Distância">
            {typeof ride.distance === 'number' ? `${ride.distance.toFixed(1)} km` : '—'}
          </Field>
          <Field label="Duração">
            {typeof ride.duration === 'number' ? `${ride.duration.toFixed(0)} min` : '—'}
          </Field>
        </dl>

        <dl className="grid grid-cols-1 gap-5 border-t border-gray-200 pt-4 dark:border-gray-700 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <dt className={dt}>Total pago</dt>
            <dd className="text-2xl font-bold tabular-nums text-dark dark:text-light">
              {formatKwanza(ride.fare?.total ?? 0)}
            </dd>
          </div>
          <Field label="Receita da empresa">
            {formatKwanza(payouts?.company_earnings ?? 0)}
          </Field>
          <Field label="Ganho do motorista">
            {formatKwanza(payouts?.driver_earnings ?? 0)}
          </Field>
          <Field label="Fundo de pensões">{formatKwanza(payouts?.pension_fund ?? 0)}</Field>
        </dl>

        <section
          aria-label="Código"
          className="border-t border-gray-200 pt-4 dark:border-gray-700"
        >
          <p className={dt}>Código da corrida</p>
          <CopyField value={ride.id} />
        </section>
      </div>
    </AppModal>
  )
}

/** Read-only detail of a top-up request listed in the financial statement. */
export function TopupMovementDrawer({
  item,
  driverName,
  onClose
}: {
  item: WalletTopupRequestEntity
  driverName: string
  onClose: () => void
}) {
  return (
    <AppModal
      isOpen
      onClose={onClose}
      variant="drawer"
      size="md"
      title={`Carregamento de ${formatKwanza(item.amount)}`}
      description={fullDate(item.created_at)}
    >
      <div className="flex flex-col gap-6">
        <dl className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Motorista">{driverName}</Field>
          <Field label="Estado">
            <StatusBadge domain="walletTopup" value={item.status} />
          </Field>
          <Field label="Método de pagamento">
            {item.method ? getWalletTopupMethodTypeLabel(item.method) : '—'}
          </Field>
          <Field label="Pedido em">{fullDate(item.created_at)}</Field>
          {item.status === 'rejected' && item.rejected_reason && (
            <div className="sm:col-span-2">
              <dt className={dt}>Motivo da rejeição</dt>
              <dd className={dd}>{item.rejected_reason}</dd>
            </div>
          )}
        </dl>

        <section
          aria-label="Código"
          className="border-t border-gray-200 pt-4 dark:border-gray-700"
        >
          <p className={dt}>Código do pedido</p>
          <CopyField value={item.id} />
        </section>
      </div>
    </AppModal>
  )
}
