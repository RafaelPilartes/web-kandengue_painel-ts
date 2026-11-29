import { ApiRepository } from '@/modules/Api/factory'
import { BaseUseCase } from './BaseUseCase'
import {
  PromotionEntity,
  PromotionUsageEntity
} from '@/core/entities/Promotion'
import type { ListResponseType } from '@/interfaces/IApiResponse'
import type {
  AllowedUserRow,
  UsageCountQuery
} from '@/core/interfaces/IPromotionRepository'
import type {
  AggregateQuery,
  QueryOptions
} from '@/core/interfaces/IBaseRepository'
import type {
  AllowedUsersResult,
  CreatePromotionPayload,
  PromotionPayload,
  PromotionWriteResult
} from '@/core/interfaces/IAdminPromotionRepository'

// A normalização do código (uppercase + trim) é da API, que o usa como id do
// documento — não se duplica aqui.

export class PromotionUseCase extends BaseUseCase {
  protected readonly context = 'PromotionUseCase'

  /** Leitura — Firestore directo, as regras mantêm-na aberta ao admin. */
  private get repository() {
    return ApiRepository.promotions
  }

  /** Escrita — a API, com validação e auditoria campo a campo. */
  private get writeRepository() {
    return ApiRepository.adminPromotions
  }

  executeGetByCode(code: string): Promise<PromotionEntity | null> {
    return this.run('getByCode', () => this.repository.getByCode(code))
  }

  /*
   * As cinco escritas **não** passam pelo `run()`, como as outras acções de
   * admin que vão pela API (`executePayMissionProgress`,
   * `executeMarkFareReviewed`): o `toAppError` substituiria a mensagem da API
   * por uma genérica, e o admin deixava de saber o que falhou — "o código já
   * existe", "a data de fim é anterior à de início", "o desconto máximo só se
   * aplica a percentagens".
   */

  executeCreate(
    payload: CreatePromotionPayload
  ): Promise<PromotionWriteResult> {
    return this.writeRepository.create(payload)
  }

  executeUpdate(
    code: string,
    payload: PromotionPayload
  ): Promise<PromotionWriteResult> {
    return this.writeRepository.update(code, payload)
  }

  executeSetActive(
    code: string,
    active: boolean
  ): Promise<PromotionWriteResult> {
    return this.writeRepository.setActive(code, active)
  }

  executeAddAllowedUsersBulk(
    code: string,
    userIds: string[]
  ): Promise<AllowedUsersResult> {
    return this.writeRepository.addAllowedUsers(code, userIds)
  }

  executeRemoveAllowedUser(
    code: string,
    userId: string
  ): Promise<{ code: string; removed: boolean }> {
    return this.writeRepository.removeAllowedUser(code, userId)
  }

  executeListAllowedUsersPage(
    code: string,
    options?: { limit?: number; after?: string | null }
  ): Promise<ListResponseType<AllowedUserRow[]>> {
    return this.run('listAllowedUsersPage', () =>
      this.repository.listAllowedUsersPage(code, options)
    )
  }

  executeCountAllowedUsers(code: string): Promise<number> {
    return this.run('countAllowedUsers', () =>
      this.repository.countAllowedUsers(code)
    )
  }

  executeListUsagesPage(
    code: string,
    options?: { limit?: number; after?: string | null }
  ): Promise<ListResponseType<PromotionUsageEntity[]>> {
    return this.run('listUsagesPage', () =>
      this.repository.listUsagesPage(code, options)
    )
  }

  executeCountUsages(code: string, q?: UsageCountQuery): Promise<number> {
    return this.run('countUsages', () => this.repository.countUsages(code, q))
  }

  /** One cursor page, straight from the repository. */
  executeGetPage(
    options: QueryOptions<PromotionEntity>
  ): Promise<ListResponseType<PromotionEntity[]>> {
    return this.run('getPage', () => this.repository.getAll(options))
  }

  executeCount(q?: AggregateQuery<PromotionEntity>): Promise<number> {
    return this.run('count', () => this.repository.count(q))
  }
}

export const promotionUseCase = new PromotionUseCase()
