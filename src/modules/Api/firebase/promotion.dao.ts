// modules/Api/firebase/promotion.dao.ts
//
// **Só leitura.** As escritas saíram daqui para a API
// (`modules/Api/rest/adminPromotion.dao.ts`): as regras passaram `promotions`
// e tudo o que está por baixo a `allow write: if false`, admin incluído.
//
// O que aqui estava, e porque é que já não está:
//
// - `create` montava o documento e os 10 shards de contagem num `writeBatch`.
//   Isso é agora `POST /api/v1/admin/promotions`, na mesma transacção do
//   registo de auditoria.
// - `update` traduzia `undefined` em `deleteField()` e apagava do patch o
//   `code`, os contadores e a autoria da criação. A primeira metade é agora a
//   regra "um opcional ausente é um opcional apagado" do serviço; a segunda
//   é o schema da API, que retira esses campos do corpo — a protecção deixou
//   de estar no cliente.
// - `setActive`, `addAllowedUser(sBulk)` e `removeAllowedUser` passaram a
//   rotas próprias, cada uma com a sua linha em `auditLogs`.
//
// Assenta no motor para tudo o que lê (`getAll`/`getById`/`count`/
// `getAllByField` e os listeners). O motor também traz `create`/`update`/
// `delete`, que o `IPromotionRepository` exclui do contrato — quem consome o
// repositório pela fábrica não lhes chega.
//
// Não se declara `searchField`. A pesquisa do ecrã de promoções é pelo código
// exacto (`getByCode`): o código é o id do documento, e a pesquisa por
// substring que havia obrigava a ler as promoções todas.
import {
  collection,
  doc,
  documentId,
  getCountFromServer,
  getDoc,
  getDocs,
  limit as fbLimit,
  orderBy,
  query,
  startAfter,
  where
} from 'firebase/firestore'
import type {
  DocumentReference,
  Query,
  QueryConstraint,
  QueryDocumentSnapshot
} from 'firebase/firestore'
import { db } from '@/config/firebase.config'
import {
  PromotionEntity,
  PromotionUsageEntity,
  promotionConverter,
  promotionUsageConverter
} from '@/core/entities/Promotion'
import type {
  AllowedUserRow,
  IPromotionRepository,
  UsageCountQuery
} from '@/core/interfaces/IPromotionRepository'
import type { ListResponseType } from '@/interfaces/IApiResponse'
import { AppError } from '@/domain/errors/AppError'
import { firebaseCollections } from '@/constants/firebaseCollections'
import { toDate } from '@/helpers/firestore'
import { BaseFirebaseDAO } from './BaseFirebaseDAO'

function normalizeCode(code: string): string {
  return code.trim().toUpperCase()
}

export class FirebasePromotionDAO
  extends BaseFirebaseDAO<PromotionEntity>
  implements IPromotionRepository
{
  private readonly usagesRef = collection(
    db,
    firebaseCollections.promotionUsages.root
  )

  constructor() {
    super(firebaseCollections.promotions.root, promotionConverter, 'promo')
  }

  /** Atalho de leitura — o código normalizado é o id do documento. */
  async getByCode(code: string): Promise<PromotionEntity | null> {
    return this.getById(normalizeCode(code))
  }

  /** One page of a collection or subcollection, keyed by document id. */
  private async page<R extends { id: string }>(
    base: Query,
    cursorRef: DocumentReference,
    map: (d: QueryDocumentSnapshot) => R,
    limitValue: number,
    after?: string | null
  ): Promise<ListResponseType<R[]>> {
    const cursorSnap = after ? await getDoc(cursorRef) : null
    if (after && !cursorSnap?.exists()) {
      throw new AppError(
        'not-found',
        `Cursor "${after}" não existe — a lista não pode continuar.`
      )
    }
    const paged = cursorSnap?.exists()
      ? query(base, startAfter(cursorSnap), fbLimit(limitValue + 1))
      : query(base, fbLimit(limitValue + 1))
    const snap = await getDocs(paged)
    const hasMore = snap.docs.length > limitValue
    const data = (hasMore ? snap.docs.slice(0, limitValue) : snap.docs).map(map)
    return {
      data,
      pagination: {
        limit: limitValue,
        count: data.length,
        cursor: data.length ? data[data.length - 1].id : null,
        hasMore
      }
    }
  }

  // ─────────────── Allowed users ───────────────

  /** Ordered by document id (the user id): always present, and the count agrees. */
  async listAllowedUsersPage(
    code: string,
    { limit = 20, after }: { limit?: number; after?: string | null } = {}
  ): Promise<ListResponseType<AllowedUserRow[]>> {
    try {
      const sub = collection(this.ref, normalizeCode(code), 'allowed_users')
      return await this.page(
        query(sub, orderBy(documentId())),
        doc(sub, after ?? 'none'),
        d => {
          const data = d.data()
          return {
            id: d.id,
            user_id: data.user_id ?? d.id,
            added_at: toDate(data.added_at) ?? new Date(),
            added_by: data.added_by ?? 'unknown'
          }
        },
        limit,
        after
      )
    } catch (err) {
      return this.fail('listAllowedUsersPage', err)
    }
  }

  async countAllowedUsers(code: string): Promise<number> {
    try {
      const sub = collection(this.ref, normalizeCode(code), 'allowed_users')
      return (await getCountFromServer(sub)).data().count
    } catch (err) {
      return this.fail('countAllowedUsers', err)
    }
  }

  // ─────────────── Usages ───────────────

  /** Usages of one promotion, newest first (index: promotion_id, created_at desc). */
  async listUsagesPage(
    code: string,
    { limit = 20, after }: { limit?: number; after?: string | null } = {}
  ): Promise<ListResponseType<PromotionUsageEntity[]>> {
    try {
      return await this.page(
        query(
          this.usagesRef,
          where('promotion_id', '==', normalizeCode(code)),
          orderBy('created_at', 'desc')
        ),
        doc(this.usagesRef, after ?? 'none'),
        d => promotionUsageConverter.fromFirestore(d, {}),
        limit,
        after
      )
    } catch (err) {
      return this.fail('listUsagesPage', err)
    }
  }

  /**
   * Count of usages of one promotion. Equality only (`status`) or a
   * `created_at` range — never both, so each shape has one known index.
   */
  async countUsages(code: string, q: UsageCountQuery = {}): Promise<number> {
    try {
      const constraints: QueryConstraint[] = [
        where('promotion_id', '==', normalizeCode(code))
      ]
      if (q.status) constraints.push(where('status', '==', q.status))
      if (q.createdFrom) constraints.push(where('created_at', '>=', q.createdFrom))
      if (q.createdBefore) constraints.push(where('created_at', '<', q.createdBefore))
      return (
        await getCountFromServer(query(this.usagesRef, ...constraints))
      ).data().count
    } catch (err) {
      return this.fail('countUsages', err)
    }
  }
}
