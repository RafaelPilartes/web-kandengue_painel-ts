import { useState } from 'react'
import { rideChargeOnScreen } from '@/helpers/fareReview'
import type { RideInterface } from '@/interfaces/IRide'
import { CopyField } from '@/components/CopyField'
import { StatusBadge } from '@/components/ui/status-badge'
import { Avatar } from '@/components/ui/avatar'
import { formatDateTimeFromFirestore } from '@/utils/date'
import { formatKwanza } from '@/utils/number'
import {
  Mail,
  Phone,
  Package,
  X,
  MapPin,
  Navigation,
  Minimize2,
  Maximize2
} from 'lucide-react'

interface RideDetailsPanelProps {
  ride: RideInterface
  onClose: () => void
  onFocusMap: () => void
}

/** What the admin reads for the parcel size stored on a delivery. */
const ITEM_SIZE_LABELS: Record<string, string> = {
  small: 'pequeno',
  medium: 'médio',
  large: 'grande'
}

const iconButton =
  'p-1.5 hover:bg-white dark:hover:bg-gray-700 rounded-lg text-gray-500 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200'

export function RideDetailsPanel({
  ride,
  onClose,
  onFocusMap
}: RideDetailsPanelProps) {
  const [isMinimized, setIsMinimized] = useState(false)

  /*
   * ⚠️ The `fare` only exists after the close; without this a ride in
   * progress showed 0 AOA in both places below. See `rideChargeOnScreen`.
   */
  const charge = rideChargeOnScreen(ride)

  return (
    <div
      className={`absolute top-4 right-4 z-10 bg-white dark:bg-gray-900 rounded-xl shadow-2xl border border-gray-100 dark:border-gray-700 flex flex-col overflow-hidden transition-all duration-300 ${
        isMinimized ? 'w-80' : 'w-full max-w-md max-h-[calc(100vh-2rem)]'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/50">
        <div className="flex items-center gap-3 flex-1 overflow-hidden">
          <div className="flex-1 overflow-hidden">
            <h3
              className="font-bold text-gray-900 dark:text-white"
              title={`Código: ${ride.id}`}
            >
              {isMinimized ? 'Corrida' : 'Detalhes da corrida'}
            </h3>
          </div>
          {isMinimized && (
            <div className="flex items-center gap-3">
              <StatusBadge domain="ride" value={ride.status} />
              <div className="text-right">
                <div className="text-sm font-bold text-gray-900 dark:text-white">
                  {formatKwanza(charge.total)}
                </div>
                {charge.provisional && (
                  <div className="text-xs text-gray-500 dark:text-gray-400">
                    a confirmar
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onFocusMap}
            className={iconButton}
            title="Centrar no mapa"
            aria-label="Centrar no mapa"
          >
            <Navigation size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setIsMinimized(!isMinimized)}
            className={iconButton}
            title={isMinimized ? 'Expandir' : 'Minimizar'}
            aria-label={isMinimized ? 'Expandir painel' : 'Minimizar painel'}
          >
            {isMinimized ? (
              <Maximize2 size={18} aria-hidden="true" />
            ) : (
              <Minimize2 size={18} aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-900/20 rounded-lg text-gray-500 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200"
            title="Fechar"
            aria-label="Fechar painel"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>
      </div>

      {!isMinimized && (
        <div className="overflow-y-auto p-4 space-y-6">
          {/* State and amount */}
          <div className="flex items-center justify-between bg-gray-50 dark:bg-gray-800/50 p-3 rounded-lg border border-gray-100 dark:border-gray-700">
            <StatusBadge domain="ride" value={ride.status} />
            <div className="text-right">
              <div className="text-lg font-bold text-gray-900 dark:text-white">
                {formatKwanza(charge.total)}
              </div>
              {charge.provisional && (
                <div className="text-xs text-gray-500 dark:text-gray-400">
                  a confirmar
                </div>
              )}
              <div className="text-xs text-gray-500 dark:text-gray-400">
                Valor total
              </div>
            </div>
          </div>

          {/* Locations */}
          <div className="relative space-y-6">
            <div className="absolute left-[19px] top-8 bottom-8 w-0.5 bg-gray-200 dark:bg-gray-700 border-l border-dashed border-gray-300 dark:border-gray-600" />

            <div className="flex gap-4 relative">
              <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center shrink-0 z-10 border-4 border-white dark:border-gray-900">
                <MapPin
                  size={18}
                  aria-hidden="true"
                  className="text-blue-600 dark:text-blue-400"
                />
              </div>
              <div className="flex-1">
                <h4 className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-1">
                  Origem
                </h4>
                <p className="text-sm font-medium text-gray-900 dark:text-white leading-tight">
                  {ride.pickup.name}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 leading-relaxed">
                  {ride.pickup.description}
                </p>
              </div>
            </div>

            <div className="flex gap-4 relative">
              <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center shrink-0 z-10 border-4 border-white dark:border-gray-900">
                <MapPin
                  size={18}
                  aria-hidden="true"
                  className="text-gray-600 dark:text-gray-400"
                />
              </div>
              <div className="flex-1">
                <h4 className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-1">
                  Destino
                </h4>
                <p className="text-sm font-medium text-gray-900 dark:text-white leading-tight">
                  {ride.dropoff.name}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 leading-relaxed">
                  {ride.dropoff.description}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* Driver */}
            <div className="space-y-3 min-w-0">
              <h4 className="font-medium text-sm text-gray-900 dark:text-white pb-2 border-b border-gray-100 dark:border-gray-800">
                Motorista
              </h4>
              <div className="flex items-center gap-3">
                <Avatar src={ride.driver?.photo} alt={ride.driver?.name} size="base" />
                <div className="min-w-0">
                  <h5 className="font-medium text-sm text-gray-900 dark:text-white truncate">
                    {ride.driver?.name || 'Sem motorista'}
                  </h5>
                  {ride.driver?.rating ? (
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      Avaliação {ride.driver.rating}
                    </p>
                  ) : null}
                </div>
              </div>
              <div className="space-y-1.5">
                <CopyField
                  icon={<Mail size={12} />}
                  value={ride.driver?.email || '—'}
                />
                <CopyField
                  icon={<Phone size={12} />}
                  value={ride.driver?.phone || '—'}
                />
              </div>
            </div>

            {/* Passenger */}
            <div className="space-y-3 min-w-0">
              <h4 className="font-medium text-sm text-gray-900 dark:text-white pb-2 border-b border-gray-100 dark:border-gray-800">
                Passageiro
              </h4>
              <div className="flex items-center gap-3">
                <Avatar src={ride.user?.photo} alt={ride.user?.name} size="base" />
                <h5 className="font-medium text-sm text-gray-900 dark:text-white truncate">
                  {/* ⚠️ Without the private doc a new ride carries no name —
                      see `ridePersonNames` in helpers/rideContacts. */}
                  {ride.user?.name || 'Passageiro sem nome'}
                </h5>
              </div>
            </div>
          </div>

          {/* Timeline chips */}
          <div className="flex flex-wrap gap-2 pt-2">
            {[
              {
                label: 'Pedida às',
                value: ride.created_at
                  ? formatDateTimeFromFirestore(ride.created_at as any).time
                  : '—'
              },
              {
                label: 'Actualizada às',
                value: ride.updated_at
                  ? formatDateTimeFromFirestore(ride.updated_at as any).time
                  : '—'
              },
              {
                label: 'Duração',
                value: ride.duration ? `${ride.duration} min` : '—'
              }
            ].map(chip => (
              <div
                key={chip.label}
                className="px-3 py-1.5 rounded-lg bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 flex flex-col items-center min-w-[80px]"
              >
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  {chip.label}
                </span>
                <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                  {chip.value}
                </span>
              </div>
            ))}
          </div>

          {/* Delivery details */}
          {ride.type === 'delivery' && ride.details && (
            <div className="mt-4 bg-orange-50 dark:bg-orange-900/10 border border-orange-100 dark:border-orange-900/30 rounded-lg p-3">
              <h4 className="text-sm font-semibold text-orange-800 dark:text-orange-400 mb-2 flex items-center gap-2">
                <Package size={14} aria-hidden="true" /> Detalhes da entrega
              </h4>
              <div className="text-sm text-gray-700 dark:text-gray-300 space-y-1">
                <p>
                  <span className="font-medium">Artigo:</span>{' '}
                  {ride.details.item?.type || '—'}
                  {ride.details.item?.size
                    ? ` (tamanho ${ITEM_SIZE_LABELS[ride.details.item.size] ?? '—'})`
                    : ''}
                </p>
                <p>
                  <span className="font-medium">Destinatário:</span>{' '}
                  {ride.details.receiver?.name ?? '—'}
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
