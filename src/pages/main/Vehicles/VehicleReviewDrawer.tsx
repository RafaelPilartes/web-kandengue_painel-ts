import { Link } from 'react-router-dom'
import { VEHICLE_TYPE_LABELS } from '@rafaelpilartes/kandengue-shared/constants'

import { ReviewDrawer } from '@/components/review/ReviewDrawer'
import type { MediaItem } from '@/components/review/MediaGallery'
import { EntityName } from '@/components/ui/entity-name'
import { StatusBadge } from '@/components/ui/status-badge'
import { VEHICLE_REJECTION_PRESETS } from '@/constants/reviewReasons'
import { routsNameMain } from '@/constants/routsName'
import type { VehicleEntity } from '@/core/entities/Vehicle'
import type { DriverEntity } from '@/core/entities/Driver'
import { getDocumentTypeLabel } from '@/utils/gettersLabels'
import type { DocumentEntity } from '@/core/entities/Document'

export const formatReviewDate = (value?: Date | null) =>
  value
    ? new Intl.DateTimeFormat('pt-AO', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'Africa/Luanda'
      }).format(value)
    : '—'

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-gray-500 dark:text-gray-400">{label}</dt>
      <dd className="text-sm text-dark dark:text-light">{children}</dd>
    </div>
  )
}

/**
 * Detail of a vehicle under review: gallery first (the vehicle photo and its
 * documents), then the data, with the decision in the footer. The handlers are
 * the page's own; nothing is written from here.
 */
export function VehicleReviewDrawer({
  vehicle,
  driver,
  documents,
  canDecide,
  isPending,
  onClose,
  onApprove,
  onReject
}: {
  vehicle: VehicleEntity
  driver?: DriverEntity
  documents: DocumentEntity[]
  /** Holds `manage_vehicles`, which the review route requires. Without it the drawer is read-only. */
  canDecide: boolean
  isPending: boolean
  onClose: () => void
  onApprove: () => Promise<void>
  onReject: (reason: string) => Promise<void>
}) {
  const media: MediaItem[] = [
    ...(vehicle.image
      ? [{ url: vehicle.image, label: 'Foto da viatura' }]
      : []),
    ...documents.map(document => ({
      url: document.url,
      label: getDocumentTypeLabel(document.type),
      badge: <StatusBadge domain="document" value={document.status} />
    }))
  ]

  const isRejected = vehicle.status === 'rejected'
  const plate = vehicle.plate || 'sem matrícula'

  return (
    <ReviewDrawer
      isOpen
      onClose={onClose}
      title={`Viatura ${plate}`}
      status={<StatusBadge domain="vehicle" value={vehicle.status} />}
      media={media}
      previousRejection={
        isRejected && vehicle.rejection_reason
          ? {
              reason: vehicle.rejection_reason,
              at: vehicle.reviewed_at
                ? formatReviewDate(vehicle.reviewed_at)
                : undefined,
              by: vehicle.reviewed_by ? (
                <EntityName collection="admins" id={vehicle.reviewed_by} />
              ) : undefined
            }
          : undefined
      }
      // A validated vehicle is not withdrawn from here: the API refuses it.
      decision={
        canDecide && vehicle.status !== 'validated'
          ? {
              approveLabel: 'Validar viatura',
              // An already rejected vehicle can only be validated: the API answers
              // "unchanged" to a second rejection and the new reason would be lost.
              ...(vehicle.status === 'under_analysis'
                ? {
                    rejectLabel: 'Recusar viatura',
                    rejectConfirm: {
                      title: `Recusar a viatura ${plate}?`,
                      description: 'O motivo fica visível ao motorista na app.'
                    },
                    onReject
                  }
                : {}),
              approveConfirm: {
                title: `Validar a viatura ${plate}?`,
                description:
                  'A partir daí o motorista passa a poder receber corridas com ela.'
              },
              reasonHint: 'É isto que o motorista lê na app.',
              presets: VEHICLE_REJECTION_PRESETS,
              onApprove,
              isPending
            }
          : undefined
      }
    >
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Item label="Matrícula">{vehicle.plate || '—'}</Item>
        <Item label="Tipo">{VEHICLE_TYPE_LABELS[vehicle.type] ?? '—'}</Item>
        <Item label="Marca">{vehicle.brand || '—'}</Item>
        <Item label="Modelo">{vehicle.model || '—'}</Item>
        <Item label="Cor">{vehicle.color || '—'}</Item>
        <Item label="Motorista">
          {driver ? (
            <Link
              to={`${routsNameMain.users.drivers.viewStr}${driver.id}`}
              className="text-primary-200 hover:underline"
            >
              {driver.name}
              {driver.phone ? ` · ${driver.phone}` : ''}
            </Link>
          ) : (
            '— motorista não encontrado —'
          )}
        </Item>
        <Item label="Submetida">{formatReviewDate(vehicle.created_at)}</Item>
        {vehicle.reviewed_at && (
          <Item label="Revista">
            {formatReviewDate(vehicle.reviewed_at)}
            {vehicle.reviewed_by && (
              <>
                {' · '}
                <EntityName collection="admins" id={vehicle.reviewed_by} />
              </>
            )}
          </Item>
        )}
      </dl>
    </ReviewDrawer>
  )
}
