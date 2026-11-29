import { AlertTriangle, Pencil } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { AppModal } from '@/components/modal/AppModal'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { routsNameMain } from '@/constants/routsName'
import { rateBandLabel } from '@rafaelpilartes/kandengue-shared/functions'
import { formatKwanza } from '@/utils/number'
import {
  RIDE_TYPE_LABELS,
  VEHICLE_TYPE_LABELS
} from '@rafaelpilartes/kandengue-shared/constants'
import type {
  PricingProfileInterface,
  RateBandInterface
} from '@rafaelpilartes/kandengue-shared/interfaces'

/** `Ride type · vehicle` in words, for a profile or a service of a province. */
export function serviceLabel(service: Pick<PricingProfileInterface, 'ride_type' | 'vehicle_type'>): string {
  return `${RIDE_TYPE_LABELS[service.ride_type]} · ${VEHICLE_TYPE_LABELS[service.vehicle_type]}`
}

export function bandSummary(bands: RateBandInterface[], index: number): string {
  const band = bands[index] as RateBandInterface
  return `${rateBandLabel(band)}: ${formatKwanza(band.base_fare)} + ${formatKwanza(band.price_per_km)}/km`
}

/** All the bands of a profile, one line each, with units. */
export function BandLines({ profile }: { profile: PricingProfileInterface }) {
  return (
    <div className="flex flex-col gap-0.5 text-sm">
      {profile.rate_bands.map((band, i) => (
        <span key={`${band.start_time}-${band.end_time}`}>
          {bandSummary(profile.rate_bands, i)}
          {band.name?.trim() && (
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {' '}
              ({band.start_time} → {band.end_time})
            </span>
          )}
        </span>
      ))}
    </div>
  )
}

const dateTimeLabel = (d?: Date) =>
  d
    ? d.toLocaleString('pt-AO', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    : '—'

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-b border-gray-200 py-3 last:border-b-0 dark:border-gray-700">
      <dt className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
        {label}
      </dt>
      <dd className="text-sm text-dark dark:text-light">{children}</dd>
    </div>
  )
}

/**
 * Read-only detail of one price profile. Editing is behind "Editar", which
 * opens the existing form: nothing here writes.
 */
export function ProfileDetailDrawer({
  profile,
  regionName,
  needsReview,
  onClose
}: {
  profile: PricingProfileInterface
  regionName: string
  needsReview: boolean
  onClose: () => void
}) {
  const navigate = useNavigate()

  return (
    <AppModal
      isOpen
      onClose={onClose}
      variant="drawer"
      size="md"
      title={serviceLabel(profile)}
      description={regionName}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Fechar
          </Button>
          <Button
            icon={<Pencil size={16} aria-hidden="true" />}
            onClick={() =>
              navigate(`${routsNameMain.pricing.profileEditStr}${profile.id}`)
            }
          >
            Editar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <Badge tone={profile.active ? 'success' : 'warning'}>
            {profile.active ? 'Activo' : 'Inactivo'}
          </Badge>
          {needsReview && (
            <Badge tone="warning">
              <AlertTriangle size={12} aria-hidden="true" /> Preços por rever
            </Badge>
          )}
        </div>
        <dl className="flex flex-col">
          <Row label="Província">{regionName}</Row>
          <Row label="Faixas de preço">
            <BandLines profile={profile} />
          </Row>
          <Row label="Preço mínimo">
            {profile.min_fare > 0 ? formatKwanza(profile.min_fare) : '—'}
          </Row>
          <Row label="Repartição">
            Motorista {profile.payouts.driver_percent} % · Empresa{' '}
            {profile.payouts.company_percent} % · Fundo de pensões{' '}
            {profile.payouts.pension_fund_percent} %
          </Row>
          <Row label="Versão">v{profile.version}</Row>
          <Row label="Actualizado">{dateTimeLabel(profile.updated_at)}</Row>
        </dl>
      </div>
    </AppModal>
  )
}
