import type { ListResponseType } from '@/interfaces/IApiResponse'
import type { AggregateQuery, QueryOptions } from './IBaseRepository'
import {
  ReferralEarningEntity,
  WithdrawalRequestEntity
} from '../entities/Promotion'

/**
 * Não estende `IBaseRepository`: isso traria `create`, `update` e `delete`
 * de volta ao tipo — mesmo que a implementação os recusasse em runtime.
 * As escritas vivem na API. Ver `IWalletRepository`.
 */
export interface IWithdrawalRepository {
  getAll(
    options?: QueryOptions<WithdrawalRequestEntity>
  ): Promise<ListResponseType<WithdrawalRequestEntity[]>>

  getById(id: string): Promise<WithdrawalRequestEntity | null>

  count(q?: AggregateQuery<WithdrawalRequestEntity>): Promise<number>

  /**
   * Resolve os earnings ligados a um saque (para o detalhe).
   */
  getEarningsByIds(ids: string[]): Promise<ReferralEarningEntity[]>
}
