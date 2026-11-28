// core/interfaces/IPromotionRepository.ts
import type { IBaseRepository } from './IBaseRepository'
import type { AllowedUser } from '@rafaelpilartes/kandengue-shared/interfaces'
import type { ListResponseType } from '@/interfaces/IApiResponse'
import type {
  PromotionEntity,
  PromotionUsageEntity
} from '../entities/Promotion'

/** An allowed user with the `id` the cursor lists need (the user id). */
export type AllowedUserRow = AllowedUser & { id: string }

/** Usage count shapes: equality on `status`, or a `created_at` range. */
export interface UsageCountQuery {
  status?: string
  createdFrom?: Date
  createdBefore?: Date
}

/**
 * **Só leitura.** As escritas saíram daqui para o `IAdminPromotionRepository`,
 * que fala com `/api/v1/admin/promotions*`.
 *
 * As regras passaram `promotions` e tudo o que está por baixo a
 * `allow write: if false`, admin incluído: o que este repositório tentasse
 * escrever rebentava com `permission-denied`. A leitura fica
 * (`allow read: if autenticado()`) — é o painel que lista as promoções, os
 * permitidos e os usos.
 *
 * `create`, `update` e `delete` do motor são excluídos do contrato de
 * propósito. A classe herda-os do `BaseFirebaseDAO`, mas quem a consome vê
 * este tipo e não lhes chega.
 */
export interface IPromotionRepository
  extends Omit<
    IBaseRepository<PromotionEntity>,
    'create' | 'update' | 'delete'
  > {
  /** Atalho de leitura — o código normalizado é o id do documento. */
  getByCode(code: string): Promise<PromotionEntity | null>

  /** One cursor page of the allowed users (subcollection), by user id. */
  listAllowedUsersPage(
    code: string,
    options?: { limit?: number; after?: string | null }
  ): Promise<ListResponseType<AllowedUserRow[]>>

  countAllowedUsers(code: string): Promise<number>

  /** One cursor page of the promotion's usages, newest first. */
  listUsagesPage(
    code: string,
    options?: { limit?: number; after?: string | null }
  ): Promise<ListResponseType<PromotionUsageEntity[]>>

  countUsages(code: string, q?: UsageCountQuery): Promise<number>
}
