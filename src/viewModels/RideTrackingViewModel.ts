// viewModels/RideTrackingViewModel.ts
import { RideTrackingEntity } from '@/core/entities/RideTracking'
import { rideTrackingUseCase } from '@/domain/usecases/rideTrackingUseCase'
import { useEffect, useState } from 'react'

export function useRideTrackingRealtime(rideId?: string) {
  const [tracking, setTracking] = useState<RideTrackingEntity | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    if (!rideId) {
      setTracking(null)
      return
    }

    setIsLoading(true)
    const unsubscribe = rideTrackingUseCase.listenByRideId(
      rideId,
      data => {
        setTracking(data)
        setIsLoading(false)
      },
      err => {
        console.error(`Erro no listener de tracking da corrida ${rideId}:`, err)
        setIsLoading(false)
      }
    )

    return () => unsubscribe()
  }, [rideId])

  return { tracking, isLoading }
}
