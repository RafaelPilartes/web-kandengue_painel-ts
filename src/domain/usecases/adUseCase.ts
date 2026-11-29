import type { AdStatus } from '@rafaelpilartes/kandengue-shared/types'
import { ApiRepository } from '@/modules/Api/factory'
import { BaseUseCase } from './BaseUseCase'
import type { AdEntity, AdStatsDay } from '@/core/entities/Ad'
import type { ListResponseType } from '@/interfaces/IApiResponse'
import type {
  AggregateQuery,
  QueryOptions
} from '@/core/interfaces/IBaseRepository'
import type { AdWritePayload } from '@/core/interfaces/IAdminAdRepository'

export class AdUseCase extends BaseUseCase {
  protected readonly context = 'AdUseCase'

  /** Reads — direct Firestore, the rules keep them open to the admin. */
  private get repository() {
    return ApiRepository.ads
  }

  /** Writes — the API, with validation per type and the audit log. */
  private get writeRepository() {
    return ApiRepository.adminAds
  }

  executeGetPage(options: QueryOptions<AdEntity>): Promise<ListResponseType<AdEntity[]>> {
    return this.run('getPage', () => this.repository.getAll(options))
  }

  executeCount(query?: AggregateQuery<AdEntity>): Promise<number> {
    return this.run('count', () => this.repository.count(query))
  }

  executeGetById(id: string): Promise<AdEntity | null> {
    return this.run('getById', () => this.repository.getById(id))
  }

  executeSearchByName(
    term: string,
    opts?: { status?: AdStatus; limit?: number }
  ): Promise<AdEntity[]> {
    return this.run('searchByName', () => this.repository.searchByName(term, opts))
  }

  executeGetStatsRange(
    adId: string,
    fromDay: string,
    toDay: string
  ): Promise<AdStatsDay[]> {
    return this.run('getStatsRange', () =>
      this.repository.getStatsRange(adId, fromDay, toDay)
    )
  }

  /*
   * The writes do **not** go through `run()`: `toAppError` would replace the
   * API's message with a generic one, and the admin would stop seeing what the
   * server refused ("o código não existe", "a data de fim é anterior…").
   */
  executeCreate(payload: AdWritePayload): Promise<{ id: string }> {
    return this.writeRepository.create(payload)
  }

  executeUpdate(id: string, payload: AdWritePayload): Promise<void> {
    return this.writeRepository.update(id, payload)
  }

  executeSetStatus(id: string, status: AdStatus): Promise<void> {
    return this.writeRepository.setStatus(id, status)
  }
}

export const adUseCase = new AdUseCase()
