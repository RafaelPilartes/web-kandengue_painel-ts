import { useQuery } from '@tanstack/react-query'
import { metricsDailyUseCase } from '@/domain/usecases/metricsDailyUseCase'
import { firebaseCollections } from '@/constants/firebaseCollections'
import type { MetricsDailyDoc } from '@/core/entities/MetricsDaily'

const EMPTY: MetricsDailyDoc[] = []

/**
 * The daily summaries from `fromDay` to `toDay` (Luanda days, inclusive).
 * Replaces reading rides to add them up: one document per day.
 */
export function useDailyMetrics(
  fromDay: string,
  toDay: string,
  opts: { staleTime?: number; enabled?: boolean } = {}
) {
  const query = useQuery({
    queryKey: [firebaseCollections.metricsDaily.root, fromDay, toDay],
    queryFn: () => metricsDailyUseCase.executeGetRange(fromDay, toDay),
    staleTime: opts.staleTime ?? 60_000,
    enabled: opts.enabled ?? true
  })
  return {
    docs: query.data ?? EMPTY,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch
  }
}
