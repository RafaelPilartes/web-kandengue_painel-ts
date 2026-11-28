import { ApiRepository } from '@/modules/Api/factory'
import { BaseUseCase } from './BaseUseCase'
import { AppError } from '@/domain/errors/AppError'
import type { ApplicationEntity } from '@/core/entities/Application'
import type { ListResponseType } from '@/interfaces/IApiResponse'
import type {
  AggregateQuery,
  FieldPath,
  QueryOptions
} from '@/core/interfaces/IBaseRepository'

export class ApplicationUseCase extends BaseUseCase {
  protected readonly context = 'ApplicationUseCase'

  private get repository() {
    return ApiRepository.applications
  }

  /** One cursor page, straight from the repository (no offset shim). */
  executeGetPage(
    options: QueryOptions<ApplicationEntity>
  ): Promise<ListResponseType<ApplicationEntity[]>> {
    return this.run('getPage', () => this.repository.getAll(options))
  }

  executeCount(q?: AggregateQuery<ApplicationEntity>): Promise<number> {
    return this.run('count', () => this.repository.count(q))
  }

  executeSearch(
    term: string,
    opts?: { filters?: Partial<ApplicationEntity>; limit?: number }
  ): Promise<ApplicationEntity[]> {
    return this.run('search', () => this.repository.search(term, opts))
  }

  executeGetById(id: string): Promise<ApplicationEntity | null> {
    return this.run('getById', () => this.repository.getById(id))
  }

  executeGetOneByField(
    field: FieldPath<ApplicationEntity>,
    value: unknown
  ): Promise<ApplicationEntity | null> {
    return this.run('getOneByField', () =>
      this.repository.getOneByField(field, value)
    )
  }

  executeGetAllByField(
    field: FieldPath<ApplicationEntity>,
    value: unknown,
    limit?: number
  ): Promise<ListResponseType<ApplicationEntity[]>> {
    return this.run('getAllByField', async () => {
      const filters = { [field]: value } as Partial<ApplicationEntity>

      const { data, pagination } = await this.repository.getAll({
        filters,
        limit
      })

      return { data, pagination }
    })
  }

  executeGetByEmail(email: string): Promise<ApplicationEntity | null> {
    return this.run('getByEmail', () => this.repository.getByEmail(email))
  }

  executeCreate(
    application: Omit<ApplicationEntity, 'id'>
  ): Promise<ApplicationEntity> {
    return this.run('create', () => {
      if (
        !application.first_name ||
        !application.last_name ||
        !application.email
      ) {
        throw new AppError(
          'failed-precondition',
          'Nome, sobrenome e email são obrigatórios.'
        )
      }
      return this.repository.create(application)
    })
  }

  executeUpdate(
    id: string,
    application: Partial<ApplicationEntity>
  ): Promise<ApplicationEntity> {
    return this.run('update', () => this.repository.update(id, application))
  }

  executeDelete(id: string): Promise<void> {
    return this.run('delete', () => this.repository.delete(id))
  }
}

export const applicationUseCase = new ApplicationUseCase()
