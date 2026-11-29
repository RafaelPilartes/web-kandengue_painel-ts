import { MapPin, Clock, CreditCard, User as UserIcon } from 'lucide-react'
import { rideChargeOnScreen } from '@/helpers/fareReview'
import type { RideInterface } from '@/interfaces/IRide'
import { formatDateTimeFromFirestore } from '@/utils/date'
import { rateBandLabel, rideRateBand } from '@rafaelpilartes/kandengue-shared/functions'
import { formatKwanza } from '@/utils/number'
import { StatusBadge } from '@/components/ui/status-badge'
import { Avatar } from '@/components/ui/avatar'
import { AppModal } from '@/components/modal/AppModal'

const formatFullDate = (timestamp: any) => {
  if (!timestamp) return '—'
  const { date, time } = formatDateTimeFromFirestore(timestamp)
  return `${date} às ${time}`
}

interface RideDetailsDrawerProps {
  ride: RideInterface | null
  isOpen: boolean
  onClose: () => void
}

export function RideDetailsDrawer({ ride, isOpen, onClose }: RideDetailsDrawerProps) {
  if (!isOpen || !ride) return null

  const isCanceled = ride.status === 'canceled'
  /*
   * ⚠️ Uma corrida cancelada mostra 0 de propósito. Nas outras o número vem
   * do `rideChargeOnScreen`: o `fare` só existe depois do fecho, e sem isto
   * uma corrida a decorrer mostrava 0 AOA.
   */
  const fareTotal = isCanceled ? 0 : rideChargeOnScreen(ride).total
  // The lib's parameter is a weak type that a V1 fare (no `pricing`) does not satisfy; the helper returns null for it.
  const appliedBand = rideRateBand(ride as Parameters<typeof rideRateBand>[0])

  return (
    <AppModal isOpen onClose={onClose} title="Detalhes da corrida">
        <div className="flex flex-col gap-6">
          {/* Status & Valor */}
          <div className="flex justify-between items-center bg-gray-50 dark:bg-baseBgDark/60 p-4 rounded-lg">
            <div>
              <span className="text-sm text-gray-500 dark:text-gray-400 block mb-1">Estado</span>
              <StatusBadge domain="ride" value={ride.status} />
            </div>
            <div className="text-right">
              <span className="text-sm text-gray-500 dark:text-gray-400 block mb-1">Valor total</span>
              <span className="text-xl font-bold text-green-600 dark:text-green-400">{formatKwanza(fareTotal)}
              </span>
            </div>
          </div>

          {/* Rota */}
          <div>
            <h4 className="font-semibold text-gray-800 dark:text-gray-200 mb-3 flex items-center gap-2">
              <MapPin size={18} /> Rota da viagem
            </h4>
            <div className="flex flex-col gap-4 relative pl-4 border-l-2 border-dashed border-gray-300 dark:border-gray-700 ml-2">
              <div className="relative">
                <div className="absolute -left-[23px] top-1 w-3 h-3 rounded-full bg-blue-500" />
                <span className="text-xs text-gray-500 block">Origem</span>
                <p className="text-sm font-medium text-gray-800 dark:text-gray-200">{ride.pickup?.name || 'Localização não definida'}</p>
              </div>
              <div className="relative">
                <div className="absolute -left-[23px] top-1 w-3 h-3 rounded-full bg-green-500" />
                <span className="text-xs text-gray-500 block">Destino</span>
                <p className="text-sm font-medium text-gray-800 dark:text-gray-200">{ride.dropoff?.name || 'Localização não definida'}</p>
              </div>
            </div>
            <div className="flex gap-4 mt-4 text-sm text-gray-600 dark:text-gray-400 bg-blue-50 dark:bg-blue-900/20 p-3 rounded-md">
              <span>Distância: <strong>{ride.distance?.toFixed(1) || 0} km</strong></span>
              <span>•</span>
              <span>Duração: <strong>{ride.duration?.toFixed(0) || 0} min</strong></span>
            </div>
          </div>

          <hr className="border-gray-200 dark:border-gray-800" />

          {/* Timeline */}
          <div>
            <h4 className="font-semibold text-gray-800 dark:text-gray-200 mb-3 flex items-center gap-2">
              <Clock size={18} /> Linha do tempo
            </h4>
            <div className="text-sm space-y-2 text-gray-600 dark:text-gray-300">
              <div className="flex justify-between">
                <span>Pedido em:</span>
                <span className="font-medium">{ride.created_at ? formatFullDate(ride.created_at) : '—'}</span>
              </div>
              {ride.waiting_start_at && (
                <div className="flex justify-between">
                  <span>Chegada à recolha:</span>
                  <span className="font-medium">{formatFullDate(ride.waiting_start_at)}</span>
                </div>
              )}
              {ride.completed_at && (
                <div className="flex justify-between">
                  <span>Concluída em:</span>
                  <span className="font-medium">{formatFullDate(ride.completed_at)}</span>
                </div>
              )}
              {ride.canceled_at && (
                <div className="flex justify-between text-red-500">
                  <span>Cancelada em:</span>
                  <span className="font-medium">{formatFullDate(ride.canceled_at)}</span>
                </div>
              )}
              {ride.cancel_reason && (
                <div className="mt-2 p-2 bg-red-50 dark:bg-red-900/20 text-red-600 text-xs rounded border border-red-100 dark:border-red-900/30">
                  <strong>Motivo:</strong> {ride.cancel_reason}
                </div>
              )}
            </div>
          </div>

          <hr className="border-gray-200 dark:border-gray-800" />

          {/* Motorista */}
          <div>
            <h4 className="font-semibold text-gray-800 dark:text-gray-200 mb-3 flex items-center gap-2">
              <UserIcon size={18} /> Motorista
            </h4>
            {ride.driver ? (
              <div className="flex items-center gap-3 bg-gray-50 dark:bg-baseBgDark/60 p-3 rounded-lg">
                <Avatar src={ride.driver.photo} alt={ride.driver.name} fallback={ride.driver.name?.substring(0,2) || 'MO'} size="md" />
                <div>
                  <p className="text-sm font-medium text-gray-800 dark:text-gray-200">{ride.driver.name}</p>
                  <p className="text-xs text-gray-500">{ride.driver.phone || 'Sem telefone registado'}</p>
                </div>
              </div>
            ) : (
              <p className="text-sm text-gray-500 italic">Nenhum motorista atribuído.</p>
            )}
          </div>

          <hr className="border-gray-200 dark:border-gray-800" />

          {/* Financeiro */}
          {ride.fare && (
            <div>
              <h4 className="font-semibold text-gray-800 dark:text-gray-200 mb-3 flex items-center gap-2">
                <CreditCard size={18} /> Resumo financeiro
              </h4>
              <div className="text-sm space-y-2 text-gray-600 dark:text-gray-300">
                {appliedBand && (
                  <div className="flex justify-between">
                    <span>Tarifa aplicada:</span>
                    <span>{rateBandLabel(appliedBand)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Tarifa base:</span>
                  <span>{formatKwanza(ride.fare.breakdown?.base_fare || 0)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Custo de distância:</span>
                  <span>{formatKwanza(ride.fare.breakdown?.distance_cost || 0)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Custo de espera:</span>
                  <span>{formatKwanza(ride.fare.breakdown?.wait_cost || 0)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Taxa de seguro:</span>
                  <span>{formatKwanza(ride.fare.breakdown?.insurance_fee || 0)}</span>
                </div>
                {(ride.fare.breakdown?.discount || 0) > 0 && (
                  <div className="flex justify-between text-green-500">
                    <span>Desconto:</span>
                    <span>−{formatKwanza(ride.fare.breakdown?.discount || 0)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold pt-2 border-t border-gray-200 dark:border-gray-700">
                  <span>Total:</span>
                  <span className={isCanceled ? "text-gray-500 line-through" : ""}>{formatKwanza(fareTotal)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Fotos */}
          {(ride.proof_pickup_photo || ride.proof_dropoff_photo) && (
            <>
              <hr className="border-gray-200 dark:border-gray-800" />
              <div>
                <h4 className="font-semibold text-gray-800 dark:text-gray-200 mb-3">Fotos de prova</h4>
                <div className="flex gap-4">
                  {ride.proof_pickup_photo && (
                    <div className="flex-1">
                      <span className="text-xs text-gray-500 block mb-1">Na recolha</span>
                      <a href={ride.proof_pickup_photo} target="_blank" rel="noopener noreferrer" className="block hover:opacity-80 transition-opacity">
                        <img src={ride.proof_pickup_photo} alt="Foto de prova na recolha" className="w-full h-24 object-cover rounded-md cursor-pointer border border-gray-200 dark:border-gray-700" />
                      </a>
                    </div>
                  )}
                  {ride.proof_dropoff_photo && (
                    <div className="flex-1">
                      <span className="text-xs text-gray-500 block mb-1">No destino</span>
                      <a href={ride.proof_dropoff_photo} target="_blank" rel="noopener noreferrer" className="block hover:opacity-80 transition-opacity">
                        <img src={ride.proof_dropoff_photo} alt="Foto de prova no destino" className="w-full h-24 object-cover rounded-md cursor-pointer border border-gray-200 dark:border-gray-700" />
                      </a>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
    </AppModal>
  )
}
