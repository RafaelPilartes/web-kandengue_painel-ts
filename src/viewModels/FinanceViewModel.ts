import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { luandaDayRange } from '@rafaelpilartes/kandengue-shared/functions'
import { useDailyMetrics } from '@/viewModels/useDailyMetrics'
import { useRidesCount, useRidesList } from '@/viewModels/RideViewModel'
import {
  useWalletTopupRequestsCount,
  useWalletTopupRequestsList
} from '@/viewModels/WalletTopupRequestViewModel'
import { rideUseCase } from '@/domain/usecases/rideUseCase'
import { walletUseCase } from '@/domain/usecases/walletUseCase'
import { walletTopupRequestUseCase } from '@/domain/usecases/walletTopupRequestUseCase'
import { transactionUseCase } from '@/domain/usecases/transactionUseCase'
import type { RideEntity } from '@/core/entities/Ride'
import type { WalletTopupRequestEntity } from '@/core/entities/WalletTopupRequest'
import type { PickedEntity } from '@/components/selects/EntitySearchSelect'
import { ridePersonFilter } from '@/utils/personFilter'
import {
  latestComputedAt,
  summaryGapWarning,
  summaryGaps
} from '@/utils/dailyMetrics'
import {
  cardsFromPersonTotals,
  cardsFromSummaries,
  type FinanceCards,
  type PersonRideTotals,
  type PersonTopupTotals
} from '@/utils/financeCards'
import {
  collectAllPages,
  EXPORT_PAGE_SIZE,
  EXPORT_ROW_CAP
} from '@/utils/rangeExport'
import { toRideExportRows, toWalletTopupRequestExportRows } from '@/utils/exportRows'
import { downloadSheet } from '@/utils/exportWorkbook'

export type StatementTab = 'rides' | 'topups'

/** The summaries are one document per day, so the range is capped. */
export const MAX_RANGE_DAYS = 366

/** Top-ups that reached the wallet: Unitel confirmed, or approved by hand. */
const CREDITED_STATUSES = ['success', 'approved']
const PERSON_STALE_MS = 60_000

const DAY = /^\d{4}-\d{2}-\d{2}$/

/** Days in `[from, to]` inclusive, or null when either end is not a date. */
export function rangeDays(from: string, to: string): number | null {
  if (!DAY.test(from) || !DAY.test(to)) return null
  return (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000 + 1
}

/** Why the range cannot be read, in the words the admin reads; null when fine. */
export function rangeProblem(from: string, to: string): string | null {
  const days = rangeDays(from, to)
  if (days === null) return 'Escolha a data de início e a data de fim.'
  if (days < 1) return 'A data de início é posterior à data de fim.'
  if (days > MAX_RANGE_DAYS) return `O intervalo máximo é de ${MAX_RANGE_DAYS} dias.`
  return null
}

/** `[gte, lt)` covering the Luanda days `from` to `to`, both included. */
export function instantsOf(from: string, to: string) {
  return { gte: luandaDayRange(from).start, lt: luandaDayRange(to).end }
}

/** Equality filters of the rides tab, and which top-ups the person can have. */
export function statementFilters(person: PickedEntity | null) {
  return {
    rides: {
      status: 'completed',
      ...ridePersonFilter<RideEntity>(person)
    } as Partial<RideEntity>,
    topups: (person ? { user_id: person.id } : {}) as Partial<WalletTopupRequestEntity>,
    /** Passengers have no wallet, hence no top-ups. */
    topupsAvailable: person?.entity !== 'users'
  }
}

const TOPUPS_ANY_OF = { field: 'status', values: CREDITED_STATUSES } as const

/**
 * The cards: the daily summaries for everyone, or direct server aggregates over
 * the range for one person (no summary exists per person).
 */
export function useFinanceCards({
  from,
  to,
  person,
  valid
}: {
  from: string
  to: string
  person: PickedEntity | null
  valid: boolean
}) {
  const summaries = useDailyMetrics(from, to, { enabled: valid && !person })

  const { gte, lt } = useMemo(
    () => (valid ? instantsOf(from, to) : { gte: undefined, lt: undefined }),
    [from, to, valid]
  )
  const filters = statementFilters(person)

  const personRides = useQuery({
    queryKey: ['finance', 'person-rides', person?.entity, person?.id, from, to],
    queryFn: (): Promise<PersonRideTotals> =>
      rideUseCase.executeAggregate(
        {
          filters: filters.rides,
          range: { field: 'completed_at', gte, lt }
        },
        {
          n: { op: 'count' },
          paid: { op: 'sum', field: 'fare.total' },
          company: { op: 'sum', field: 'fare.payouts.company_earnings' },
          driver: { op: 'sum', field: 'fare.payouts.driver_earnings' },
          pension: { op: 'sum', field: 'fare.payouts.pension_fund' }
        }
      ),
    enabled: valid && !!person,
    staleTime: PERSON_STALE_MS
  })

  // The `wallet_topup` transactions carry the wallet id (the manual approval
  // carries no user id), so a driver is resolved to the wallet first.
  const isDriver = person?.entity === 'drivers'
  const wallet = useQuery({
    queryKey: ['finance', 'wallet-of', person?.id],
    queryFn: () =>
      walletUseCase.executeGetOneByField('user.id', person!.id),
    enabled: valid && isDriver,
    staleTime: PERSON_STALE_MS
  })
  const walletId = wallet.data?.id
  const personTopups = useQuery({
    queryKey: ['finance', 'person-topups', walletId, from, to],
    queryFn: (): Promise<PersonTopupTotals> =>
      transactionUseCase.executeAggregate(
        {
          filters: { wallet_id: walletId, category: 'wallet_topup' },
          range: { field: 'created_at', gte, lt }
        },
        { n: { op: 'count' }, total: { op: 'sum', field: 'amount' } }
      ),
    enabled: valid && !!walletId,
    staleTime: PERSON_STALE_MS
  })

  const topupsLoading =
    isDriver && (wallet.isLoading || (!!walletId && personTopups.isLoading))
  // A driver with no wallet has had nothing credited; a passenger has no wallet.
  const topupTotals: PersonTopupTotals | null = !isDriver
    ? null
    : walletId
      ? (personTopups.data ?? null)
      : wallet.isSuccess
        ? { n: 0, total: 0 }
        : null

  let cards: FinanceCards | undefined
  if (!valid) cards = undefined
  else if (person) {
    cards = personRides.data
      ? cardsFromPersonTotals(personRides.data, topupTotals)
      : undefined
  } else {
    cards = summaries.isLoading ? undefined : cardsFromSummaries(summaries.docs)
  }

  return {
    cards,
    isLoading: person
      ? personRides.isLoading || topupsLoading
      : summaries.isLoading,
    error: person ? personRides.error : summaries.error,
    /** Reads the failed source again (the "Tentar de novo" button). */
    refetch: () =>
      void (person ? personRides.refetch() : summaries.refetch()),
    /** The summaries say when they were computed; a person's totals are live. */
    computedAt: person ? null : latestComputedAt(summaries.docs),
    /** Days of the range whose summary is missing or stale (null: none, or n/a). */
    gapWarning:
      person || !valid || summaries.isLoading || summaries.isError
        ? null
        : summaryGapWarning(summaryGaps(summaries.docs, from, to)),
    /** A passenger has no top-ups; the card says so instead of showing zero. */
    topupsNotApplicable: !!person && !isDriver
  }
}

/** Lists and counts of both tabs of the statement, for the same range and person. */
export function useFinanceStatement({
  tab,
  from,
  to,
  person,
  valid
}: {
  tab: StatementTab
  from: string
  to: string
  person: PickedEntity | null
  valid: boolean
}) {
  const filters = statementFilters(person)
  const range = useMemo(
    () => (valid ? instantsOf(from, to) : undefined),
    [from, to, valid]
  )
  const ridesRange = range && { field: 'completed_at', ...range }
  const topupsRange = range && { field: 'created_at', ...range }

  const ridesOn = valid && tab === 'rides'
  const topupsOn = valid && tab === 'topups' && filters.topupsAvailable

  const rides = useRidesList({
    filters: filters.rides,
    range: ridesRange,
    orderBy: 'completed_at',
    enabled: ridesOn
  })
  const topups = useWalletTopupRequestsList({
    filters: filters.topups,
    anyOf: TOPUPS_ANY_OF,
    range: topupsRange,
    enabled: topupsOn
  })
  const ridesCount = useRidesCount(filters.rides, ridesRange, valid)
  const topupsCount = useWalletTopupRequestsCount(
    filters.topups,
    { anyOf: TOPUPS_ANY_OF, range: topupsRange },
    valid && filters.topupsAvailable
  )

  return {
    rides,
    topups,
    ridesCount: ridesCount.data,
    topupsCount: filters.topupsAvailable ? topupsCount.data : undefined,
    topupsAvailable: filters.topupsAvailable
  }
}

/**
 * Exports the whole active tab for the range: pages through it 200 rows at a
 * time (20 000 at most) and writes one .xlsx with the rows each list already
 * exports elsewhere.
 */
export async function exportStatementRange({
  tab,
  from,
  to,
  person,
  onProgress
}: {
  tab: StatementTab
  from: string
  to: string
  person: PickedEntity | null
  onProgress: (rows: number) => void
}): Promise<{ rows: number; truncated: boolean }> {
  const { gte, lt } = instantsOf(from, to)
  const filters = statementFilters(person)
  const period = `${from} a ${to}`
  const stamp = `${from}_a_${to}`

  if (tab === 'rides') {
    const { rows, truncated } = await collectAllPages<RideEntity>({
      fetchPage: after =>
        rideUseCase.executeGetPage({
          filters: filters.rides,
          range: { field: 'completed_at', gte, lt },
          orderBy: 'completed_at',
          orderDirection: 'desc',
          limit: EXPORT_PAGE_SIZE,
          after
        }),
      onProgress
    })
    await downloadSheet({
      filename: `corridas_concluidas_${stamp}`,
      sheetName: 'Corridas concluídas',
      title: 'Corridas concluídas',
      period,
      rows: toRideExportRows(rows)
    })
    return { rows: rows.length, truncated }
  }

  const { rows, truncated } = await collectAllPages<WalletTopupRequestEntity>({
    fetchPage: after =>
      walletTopupRequestUseCase.executeGetPage({
        filters: filters.topups,
        anyOf: TOPUPS_ANY_OF,
        range: { field: 'created_at', gte, lt },
        orderBy: 'created_at',
        orderDirection: 'desc',
        limit: EXPORT_PAGE_SIZE,
        after
      }),
    onProgress
  })
  await downloadSheet({
    filename: `carregamentos_${stamp}`,
    sheetName: 'Carregamentos',
    title: 'Carregamentos',
    period,
    rows: toWalletTopupRequestExportRows(rows)
  })
  return { rows: rows.length, truncated }
}

export { EXPORT_ROW_CAP }
