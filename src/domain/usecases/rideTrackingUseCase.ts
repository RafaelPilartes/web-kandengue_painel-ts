import { ApiRepository } from '@/modules/Api/factory'
import { BaseUseCase } from './BaseUseCase'
import type { RideTrackingEntity } from '@/core/entities/RideTracking'
import type { FieldPath } from '@/core/interfaces/IBaseRepository'

export class RideTrackingUseCase extends BaseUseCase {
  protected readonly context = 'RideTrackingUseCase'

  private get repository() {
    return ApiRepository.rideTrackings
  }

  executeGetById(id: string): Promise<RideTrackingEntity | null> {
    return this.run('getById', () => this.repository.getById(id))
  }

  executeGetOneByField(
    field: FieldPath<RideTrackingEntity>,
    value: unknown
  ): Promise<RideTrackingEntity | null> {
    return this.run('getOneByField', () =>
      this.repository.getOneByField(field, value)
    )
  }

  executeCreate(
    rideTracking: Omit<RideTrackingEntity, 'id'>
  ): Promise<RideTrackingEntity> {
    return this.run('create', () => this.repository.create(rideTracking))
  }

  executeUpdate(
    id: string,
    rideTracking: Partial<RideTrackingEntity>
  ): Promise<RideTrackingEntity> {
    return this.run('update', () => this.repository.update(id, rideTracking))
  }

  executeDelete(id: string): Promise<void> {
    return this.run('delete', () => this.repository.delete(id))
  }

  /**
   * Antes era um método próprio do DAO (`listenByRideId`), escutando só a
   * primeira alteração `added`. Traduzido para `listenAllByField`, que o
   * motor já tem — `limit: 1` preserva "só o primeiro resultado".
   */
  listenByRideId(
    rideId: string,
    /** `null` when the ride has no recorded route: the caller must stop loading. */
    onUpdate: (tracking: RideTrackingEntity | null) => void,
    onError?: (err: Error) => void
  ): () => void {
    return this.repository.listenAllByField(
      'ride_id',
      rideId,
      trackings => {
        onUpdate(trackings[0] ?? null)
      },
      onError,
      { limit: 1 }
    )
  }
}

export const rideTrackingUseCase = new RideTrackingUseCase()
