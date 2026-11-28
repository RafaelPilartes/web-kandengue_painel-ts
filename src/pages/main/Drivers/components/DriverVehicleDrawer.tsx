import { CircleFadingArrowUp } from 'lucide-react'

import { ReviewDrawer } from '@/components/review/ReviewDrawer'
import type { MediaItem } from '@/components/review/MediaGallery'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/ui/status-badge'
import { VEHICLE_REJECTION_PRESETS } from '@/constants/reviewReasons'
import { formatDateTimeFromFirestore } from '@/utils/date'
import { getDocumentTypeLabel, getVehicleTypeLabel } from '@/utils/gettersLabels'
import type { DocumentInterface } from '@/interfaces/IDocument'
import type { VehicleInterface } from '@/interfaces/IVehicle'
import { Facts } from './Facts'

/** Detail of one vehicle of a driver, with the review decision in the footer. */
export function DriverVehicleDrawer({
  vehicle,
  documents,
  isDefault,
  canReview,
  isPending,
  canSetDefault,
  onClose,
  onApprove,
  onReject,
  onSetDefault
}: {
  vehicle: VehicleInterface
  /** The documents whose `vehicle_id` is this vehicle. */
  documents: DocumentInterface[]
  isDefault: boolean
  canReview: boolean
  isPending: boolean
  canSetDefault: boolean
  onClose: () => void
  onApprove: () => Promise<void>
  onReject: (reason: string) => Promise<void>
  onSetDefault: () => void
}) {
  const media: MediaItem[] = [
    ...(vehicle.image ? [{ url: vehicle.image, label: 'Viatura' }] : []),
    ...documents.map(doc => ({
      url: doc.url,
      label: getDocumentTypeLabel(doc.type),
      badge: <StatusBadge domain="document" value={doc.status} />
    }))
  ]
  const submitted = vehicle.created_at
    ? formatDateTimeFromFirestore(vehicle.created_at as never)
    : null
  const reviewedAt = vehicle.reviewed_at
    ? formatDateTimeFromFirestore(vehicle.reviewed_at as never)
    : null

  return (
    <ReviewDrawer
      isOpen
      onClose={onClose}
      title={`Viatura ${vehicle.plate}`}
      status={<StatusBadge domain="vehicle" value={vehicle.status} />}
      media={media}
      previousRejection={
        vehicle.status === 'rejected' && vehicle.rejection_reason
          ? {
              reason: vehicle.rejection_reason,
              at: reviewedAt ? `${reviewedAt.date} às ${reviewedAt.time}` : undefined
            }
          : undefined
      }
      decision={
        canReview && vehicle.status !== 'validated'
          ? {
              approveLabel: 'Validar viatura',
              rejectLabel: 'Recusar viatura',
              approveConfirm: {
                title: `Validar a viatura ${vehicle.plate}?`,
                description:
                  'A viatura passa a poder ser usada pelo motorista para receber corridas.'
              },
              rejectConfirm: {
                title: `Recusar a viatura ${vehicle.plate}?`,
                description: 'O motivo fica visível ao motorista na app.'
              },
              reasonHint: 'É isto que o motorista lê na app.',
              presets: VEHICLE_REJECTION_PRESETS,
              onApprove,
              onReject,
              isPending
            }
          : undefined
      }
    >
      <Facts
        items={[
          ['Matrícula', vehicle.plate],
          ['Tipo', getVehicleTypeLabel(vehicle.type)],
          ['Marca', vehicle.brand],
          ['Modelo', vehicle.model],
          ['Cor', vehicle.color],
          [
            'Submetida em',
            submitted ? `${submitted.date} às ${submitted.time}` : '—'
          ],
          ['Viatura principal', isDefault ? 'Sim' : 'Não']
        ]}
      />
      {canSetDefault && !isDefault && (
        <div>
          <Button
            variant="secondary"
            icon={<CircleFadingArrowUp size={16} aria-hidden="true" />}
            onClick={onSetDefault}
          >
            Predefinir viatura
          </Button>
        </div>
      )}
    </ReviewDrawer>
  )
}
