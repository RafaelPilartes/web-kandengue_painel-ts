// viewModels/AdViewModel.ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  SEARCH_MIN_LENGTH,
  luandaDayOf
} from '@rafaelpilartes/kandengue-shared/functions'
import type { AdStatus, AdType } from '@rafaelpilartes/kandengue-shared/types'
import type { AdEntity } from '@/core/entities/Ad'
import type { AdWritePayload } from '@/core/interfaces/IAdminAdRepository'
import { firebaseCollections } from '@/constants/firebaseCollections'
import { useCursorList } from '@/hooks/useCursorList'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { adUseCase } from '@/domain/usecases/adUseCase'
import { ApiRepository } from '@/modules/Api/factory'
import {
  statsRangeError,
  type StatsRange
} from '@/pages/main/Ads/adStats'

/*
 * ⚠️ **No `withAudit` on the writes.** All three go through the API, which
 * writes to `auditLogs` inside the same transaction as the change — the same
 * reason as in `PromotionViewModel`.
 */

export type AdStatusFilter = 'all' | AdStatus
export type AdTypeFilter = 'all' | AdType

const ADS_PAGE_SIZE = 20
const ROOT = firebaseCollections.ads.root

/**
 * Equality filters of the list. Both are equalities, each shape has its own
 * index with `created_at desc`: (status), (type), (status, type).
 */
export function adFilters(
  status: AdStatusFilter,
  type: AdTypeFilter
): Partial<AdEntity> | undefined {
  const filters: Partial<AdEntity> = {}
  if (status !== 'all') filters.status = status
  if (type !== 'all') filters.type = type
  return Object.keys(filters).length > 0 ? filters : undefined
}

/** Cursor-paginated ads, newest first, for a status/type filter. */
export function useAdsList({
  status,
  type,
  enabled = true
}: {
  status: AdStatusFilter
  type: AdTypeFilter
  enabled?: boolean
}) {
  return useCursorList<AdEntity>({
    queryKey: [ROOT, 'list', status, type],
    fetchPage: after =>
      adUseCase.executeGetPage({
        filters: adFilters(status, type),
        orderBy: 'created_at',
        orderDirection: 'desc',
        limit: ADS_PAGE_SIZE,
        after
      }),
    enabled
  })
}

/** Total of ads matching the filters (one aggregate read on the server). */
export function useAdsCount(status: AdStatusFilter, type: AdTypeFilter) {
  return useQuery({
    queryKey: [ROOT, 'count', status, type],
    queryFn: () => adUseCase.executeCount({ filters: adFilters(status, type) }),
    staleTime: 60_000
  })
}

/**
 * Search by internal name (prefix) or by exact id. It combines with the status
 * filter only: the index of the name search has no type, so the page disables
 * the type filter while a search is active.
 */
export function useAdsSearch(term: string, status: AdStatusFilter) {
  return useQuery({
    queryKey: [ROOT, 'search', term, status],
    queryFn: () =>
      adUseCase.executeSearchByName(term, {
        status: status === 'all' ? undefined : status
      }),
    enabled: term.trim().length >= SEARCH_MIN_LENGTH,
    staleTime: 30_000
  })
}

export function useAdDetail(id: string | undefined) {
  const query = useQuery({
    queryKey: [ROOT, 'detail', id],
    queryFn: () => adUseCase.executeGetById(id!),
    enabled: !!id,
    staleTime: 30_000
  })
  return {
    ad: query.data ?? null,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch
  }
}

/** The daily rows of one ad for a range (≤ 90 days; an invalid range reads nothing). */
export function useAdStats(
  adId: string | undefined,
  range: StatsRange,
  enabled = true
) {
  return useQuery({
    queryKey: [ROOT, 'stats', adId, range.from, range.to],
    queryFn: () => adUseCase.executeGetStatsRange(adId!, range.from, range.to),
    enabled: !!adId && enabled && statsRangeError(range) === null,
    staleTime: 60_000
  })
}

/** The regions an ad can target, from the API (the same list pricing uses). */
export function useAdRegions() {
  return useQuery({
    queryKey: ['admin-regions'],
    queryFn: () => ApiRepository.pricing.listRegions(),
    staleTime: 10 * 60_000
  })
}

/** The promotion behind a code, or null when there is none. Read by id, so exact. */
export function usePromoCodeLookup(code: string) {
  const normalised = code.trim().toUpperCase()
  return useQuery({
    queryKey: [firebaseCollections.promotions.root, 'byCode', normalised],
    queryFn: () => ApiRepository.promotions.getByCode(normalised),
    enabled: normalised.length > 0 && !normalised.includes('/'),
    staleTime: 30_000
  })
}

/**
 * The lookup of the code being typed, waiting 400 ms after the last key.
 * `known` is true when the code exists, false when it does not, and null while
 * it is still being typed or read: the form only accepts a confirmed code.
 */
export function usePromoCodeCheck(raw: string) {
  const current = raw.trim().toUpperCase()
  const code = useDebouncedValue(current, 400)
  const lookup = usePromoCodeLookup(code)
  const settled = code === current && code.length > 0
  const known: boolean | null =
    settled && !lookup.isLoading && !lookup.isError && lookup.data !== undefined
      ? lookup.data !== null
      : null
  return { code, typing: current.length > 0 && !settled, lookup, known }
}

/** Today on the Luanda calendar, for the date inputs of the stats range. */
export function luandaToday(): string {
  return luandaDayOf(new Date())
}

export function useAdActions() {
  const queryClient = useQueryClient()
  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: [ROOT] })

  const createAd = useMutation({
    mutationFn: (payload: AdWritePayload) => adUseCase.executeCreate(payload),
    onSuccess: invalidate
  })

  const updateAd = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: AdWritePayload }) =>
      adUseCase.executeUpdate(id, payload),
    onSuccess: invalidate
  })

  const setAdStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: AdStatus }) =>
      adUseCase.executeSetStatus(id, status),
    onSuccess: invalidate
  })

  return { createAd, updateAd, setAdStatus }
}
