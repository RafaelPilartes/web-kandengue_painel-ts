// viewModels/PromotionViewModel.ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { PromotionEntity } from '@/core/entities/Promotion'
import { firebaseCollections } from '@/constants/firebaseCollections'
import { useCursorList } from '@/hooks/useCursorList'
import {
  SEARCH_MIN_LENGTH,
  addDays,
  luandaDayOf,
  luandaDayRange
} from '@rafaelpilartes/kandengue-shared/functions'
import { promotionUseCase } from '@/domain/usecases/promotionUseCase'
import type {
  CreatePromotionPayload,
  PromotionPayload
} from '@/core/interfaces/IAdminPromotionRepository'

/*
 * ⚠️ **Sem `withAudit` nas escritas.** As cinco passam pela API, que escreve
 * em `auditLogs` dentro da própria transacção da alteração — o registo não
 * pode existir sem a alteração, nem a alteração sem o registo. É o mesmo que
 * o `payMissionProgress` do `MissionViewModel` já faz, e pela mesma razão.
 *
 * O `withAudit` que aqui estava corria **no browser, depois da escrita**: um
 * documento separado, a falhar em silêncio, a não escrever nada se o
 * `auditService.setAdmin` não tivesse corrido, e a gravar os dois documentos
 * inteiros em vez de campo a campo. Mantê-lo agora dava duas linhas por
 * alteração, uma delas pior.
 */

/**
 * Mutations, fetchers and helpers of promotions — no list query, so a caller
 * that only acts does not fire a list read.
 */
export function usePromotionsActions() {
  const queryClient = useQueryClient()

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: [firebaseCollections.promotions.root]
    })

  const createPromotion = useMutation({
    mutationFn: (input: CreatePromotionPayload) =>
      promotionUseCase.executeCreate(input),
    onSuccess: invalidate
  })

  const updatePromotion = useMutation({
    mutationFn: ({
      code,
      payload
    }: {
      code: string
      payload: PromotionPayload
    }) => promotionUseCase.executeUpdate(code, payload),
    onSuccess: invalidate
  })

  const toggleActive = useMutation({
    mutationFn: ({ code, active }: { code: string; active: boolean }) =>
      promotionUseCase.executeSetActive(code, active),
    onSuccess: invalidate
  })

  const addAllowedUsersBulk = useMutation({
    // O admin vem do token, no servidor: `added_by` já não se manda daqui.
    mutationFn: ({ code, userIds }: { code: string; userIds: string[] }) =>
      promotionUseCase.executeAddAllowedUsersBulk(code, userIds)
  })

  return {
    createPromotion,
    updatePromotion,
    toggleActive,
    addAllowedUsersBulk
  }
}

export type PromotionStatusFilter = 'all' | 'active' | 'inactive' | 'expired'
export type PromotionTypeFilter = 'all' | 'percentage' | 'fixed' | 'free_ride'

const PROMOTIONS_PAGE_SIZE = 20

/**
 * Query shape of the status and type filters. Promotions have no `status`
 * field, so it is derived from `active` + `valid_until`:
 *
 * - inactive: `active == false`, newest first   (active, created_at desc)
 * - active:   `active == true`, `valid_until >= now`, by `valid_until` desc
 * - expired:  `active == true`, `valid_until < now`, by `valid_until` desc
 *             (both need (active, valid_until); the range alone is ascending)
 * - all:      no status filter, newest first
 *
 * The type filter is an equality that only has an index with `created_at`
 * (type, created_at desc), so it applies only with status `all`.
 */
export function promotionQuery(
  status: PromotionStatusFilter,
  type: PromotionTypeFilter,
  now: Date
): {
  filters?: Partial<PromotionEntity>
  range?: { field: string; gte?: Date; lt?: Date }
  orderBy: keyof PromotionEntity
} {
  switch (status) {
    case 'inactive':
      return { filters: { active: false }, orderBy: 'created_at' }
    case 'active':
      return {
        filters: { active: true },
        range: { field: 'valid_until', gte: now },
        orderBy: 'valid_until'
      }
    case 'expired':
      return {
        filters: { active: true },
        range: { field: 'valid_until', lt: now },
        orderBy: 'valid_until'
      }
    default:
      return {
        filters: type !== 'all' ? { type } : undefined,
        orderBy: 'created_at'
      }
  }
}

/** `now` rounded to the minute, so the range does not change on every render. */
function minuteNow(): Date {
  return new Date(Math.floor(Date.now() / 60_000) * 60_000)
}

/** Cursor-paginated promotions list for a status/type filter. */
export function usePromotionsList({
  status,
  type,
  enabled = true
}: {
  status: PromotionStatusFilter
  type: PromotionTypeFilter
  enabled?: boolean
}) {
  const now = minuteNow()
  return useCursorList<PromotionEntity>({
    queryKey: [firebaseCollections.promotions.root, 'list', status, type],
    fetchPage: after =>
      promotionUseCase.executeGetPage({
        ...promotionQuery(status, type, now),
        orderDirection: 'desc',
        limit: PROMOTIONS_PAGE_SIZE,
        after
      }),
    enabled
  })
}

/** Total of promotions matching the status/type filter (one aggregate read). */
export function usePromotionsCount(
  status: PromotionStatusFilter,
  type: PromotionTypeFilter
) {
  const now = minuteNow()
  return useQuery({
    queryKey: [firebaseCollections.promotions.root, 'count', status, type],
    queryFn: () => {
      const { filters, range } = promotionQuery(status, type, now)
      return promotionUseCase.executeCount({ filters, range })
    },
    staleTime: 60_000
  })
}

/** Promotion search is by exact code, which is the document id. */
export function usePromotionCodeSearch(term: string) {
  const code = term.trim().toUpperCase()
  return useQuery({
    queryKey: [firebaseCollections.promotions.root, 'byCode', code],
    queryFn: async () => {
      const promotion = await promotionUseCase.executeGetByCode(code)
      return promotion ? [promotion] : []
    },
    enabled: code.length >= SEARCH_MIN_LENGTH && !code.includes('/'),
    staleTime: 30_000
  })
}

export function usePromotionDetailViewModel(code: string | undefined) {
  const promotionQuery = useQuery({
    queryKey: [firebaseCollections.promotions.root, 'detail', code],
    queryFn: () => promotionUseCase.executeGetByCode(code!),
    enabled: !!code,
    staleTime: 30 * 1000
  })

  return {
    promotion: promotionQuery.data ?? null,
    isLoading: promotionQuery.isLoading,
    error: promotionQuery.error,
    refetch: promotionQuery.refetch
  }
}

const USAGE_STATUSES = ['used', 'reserved', 'cancelled', 'expired'] as const
const CHART_DAYS = 14

/** Cursor list of the promotion's usages, newest first. */
export function usePromotionUsagesList(code: string | undefined) {
  return useCursorList({
    queryKey: [firebaseCollections.promotions.root, 'usages', code],
    fetchPage: after =>
      promotionUseCase.executeListUsagesPage(code!, {
        limit: PROMOTIONS_PAGE_SIZE,
        after
      }),
    enabled: !!code
  })
}

export function usePromotionUsagesCount(code: string | undefined) {
  return useQuery({
    queryKey: [firebaseCollections.promotions.root, 'usagesCount', code],
    queryFn: () => promotionUseCase.executeCountUsages(code!),
    enabled: !!code,
    staleTime: 60_000
  })
}

/** One count per usage status (equality on promotion_id + status). */
export function usePromotionUsageBreakdown(code: string | undefined) {
  return useQuery({
    queryKey: [firebaseCollections.promotions.root, 'usageBreakdown', code],
    queryFn: async () => {
      const counts = await Promise.all(
        USAGE_STATUSES.map(status =>
          promotionUseCase.executeCountUsages(code!, { status })
        )
      )
      return Object.fromEntries(
        USAGE_STATUSES.map((status, i) => [status, counts[i]])
      ) as Record<(typeof USAGE_STATUSES)[number], number>
    },
    enabled: !!code,
    staleTime: 60_000
  })
}

/** Usages created per Luanda calendar day over the last 14 days (14 counts). */
export function usePromotionUsagesByDay(code: string | undefined) {
  return useQuery({
    queryKey: [firebaseCollections.promotions.root, 'usagesByDay', code],
    queryFn: async () => {
      const today = luandaDayOf(new Date())
      const days = Array.from({ length: CHART_DAYS }, (_, i) =>
        addDays(today, i - (CHART_DAYS - 1))
      )
      const data = await Promise.all(
        days.map(day => {
          const { start, end } = luandaDayRange(day)
          return promotionUseCase.executeCountUsages(code!, {
            createdFrom: start,
            createdBefore: end
          })
        })
      )
      return {
        // 'YYYY-MM-DD' -> 'D/M'
        labels: days.map(day => {
          const [, m, d] = day.split('-')
          return `${Number(d)}/${Number(m)}`
        }),
        data
      }
    },
    enabled: !!code,
    staleTime: 5 * 60_000
  })
}

export function useAllowedUsersCount(code: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: [firebaseCollections.promotions.root, 'allowedCount', code],
    queryFn: () => promotionUseCase.executeCountAllowedUsers(code!),
    enabled: !!code && enabled,
    staleTime: 60_000
  })
}

/** Cursor list of the allowed users (subcollection), by user id. */
export function useAllowedUsersList(code: string | undefined, enabled: boolean) {
  return useCursorList({
    queryKey: [firebaseCollections.promotions.root, 'allowed', code],
    fetchPage: after =>
      promotionUseCase.executeListAllowedUsersPage(code!, {
        limit: PROMOTIONS_PAGE_SIZE,
        after
      }),
    enabled: !!code && enabled
  })
}
