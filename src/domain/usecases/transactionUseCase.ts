import { ApiRepository } from '@/modules/Api/factory'
import { BaseUseCase } from './BaseUseCase'
import type { TransactionEntity } from '@/core/entities/Transaction'
import type { ListResponseType } from '@/interfaces/IApiResponse'
import type {
  AggregateQuery,
  AggregateSpec,
  FieldPath,
  QueryOptions
} from '@/core/interfaces/IBaseRepository'


export class TransactionUseCase extends BaseUseCase {
  protected readonly context = 'TransactionUseCase'

  private get repository() {
    return ApiRepository.transactions
  }

  /** One cursor page, straight from the repository (no offset shim). */
  executeGetPage(
    options: QueryOptions<TransactionEntity>
  ): Promise<ListResponseType<TransactionEntity[]>> {
    return this.run('getPage', () => this.repository.getAll(options))
  }

  executeCount(q?: AggregateQuery<TransactionEntity>): Promise<number> {
    return this.run('count', () => this.repository.count(q))
  }

  executeAggregate<K extends string>(
    q: AggregateQuery<TransactionEntity>,
    spec: AggregateSpec<K>
  ): Promise<Record<K, number>> {
    return this.run('aggregate', () => this.repository.aggregate(q, spec))
  }

  executeGetById(id: string): Promise<TransactionEntity | null> {
    return this.run('getById', () => this.repository.getById(id))
  }

  executeGetOneByField(
    field: FieldPath<TransactionEntity>,
    value: unknown
  ): Promise<TransactionEntity | null> {
    return this.run('getOneByField', () =>
      this.repository.getOneByField(field, value)
    )
  }

  executeGetAllByField(
    field: FieldPath<TransactionEntity>,
    value: unknown,
    limit?: number
  ): Promise<ListResponseType<TransactionEntity[]>> {
    return this.run('getAllByField', async () => {
      const filters = { [field]: value } as Partial<TransactionEntity>

      const { data, pagination } = await this.repository.getAll({
        filters,
        limit
      })

      return { data, pagination }
    })
  }

  executeCreate(
    transaction: Omit<TransactionEntity, 'id'>
  ): Promise<TransactionEntity> {
    return this.run('create', () => this.repository.create(transaction))
  }

  executeUpdate(
    id: string,
    transaction: Partial<TransactionEntity>
  ): Promise<TransactionEntity> {
    return this.run('update', () => this.repository.update(id, transaction))
  }

  executeDelete(id: string): Promise<void> {
    return this.run('delete', () => this.repository.delete(id))
  }
}

export const transactionUseCase = new TransactionUseCase()
