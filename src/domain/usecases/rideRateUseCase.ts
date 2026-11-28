import { ApiRepository } from '@/modules/Api/factory'
import { BaseUseCase } from './BaseUseCase'
import type { RideRateEntity } from '@/core/entities/RideRate'
import type { ListResponseType } from '@/interfaces/IApiResponse'
import type { FieldPath } from '@/core/interfaces/IBaseRepository'

/**
 * **Só leitura.** `rideRates` é legado (`allow write: if false`): quem fixa
 * preços é `pricingProfiles`, pela API. Ver `RideRateViewModel`.
 */
export class RideRateUseCase extends BaseUseCase {
  protected readonly context = 'RideRateUseCase'

  private get repository() {
    return ApiRepository.rideRates
  }

  executeGetById(id: string): Promise<RideRateEntity | null> {
    return this.run('getById', () => this.repository.getById(id))
  }

  executeGetOneByField(
    field: FieldPath<RideRateEntity>,
    value: unknown
  ): Promise<RideRateEntity | null> {
    return this.run('getOneByField', () =>
      this.repository.getOneByField(field, value)
    )
  }

  executeGetAllByField(
    field: FieldPath<RideRateEntity>,
    value: unknown,
    limit?: number
  ): Promise<ListResponseType<RideRateEntity[]>> {
    return this.run('getAllByField', async () => {
      const filters = { [field]: value } as Partial<RideRateEntity>

      const { data, pagination } = await this.repository.getAll({
        filters,
        limit
      })

      return { data, pagination }
    })
  }
}

export const rideRateUseCase = new RideRateUseCase()
