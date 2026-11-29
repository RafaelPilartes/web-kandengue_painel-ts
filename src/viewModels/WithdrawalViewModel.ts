// viewModels/WithdrawalViewModel.ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { firebaseCollections } from '@/constants/firebaseCollections'
import { useCursorList } from '@/hooks/useCursorList'
import { withdrawalUseCase } from '@/domain/usecases/withdrawalUseCase'
import {
  ReferralEarningEntity,
  WithdrawalRequestEntity
} from '@/core/entities/Promotion'

const KEY = firebaseCollections.withdrawalRequests.root

/** Approve / reject / mark-as-paid, with no list or count query. */
export function useWithdrawalsActions() {
  const queryClient = useQueryClient()

  const approve = useMutation({
    mutationFn: (id: string) => withdrawalUseCase.executeApprove(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [KEY] })
  })

  const reject = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      withdrawalUseCase.executeReject(id, reason),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [KEY] })
  })

  const markAsPaid = useMutation({
    mutationFn: (id: string) => withdrawalUseCase.executeMarkAsPaid(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [KEY] })
  })

  return { approve, reject, markAsPaid }
}

const WITHDRAWALS_PAGE_SIZE = 20

/** Cursor-paginated withdrawal requests, newest first, by equality filters. */
export function useWithdrawalsList(filters?: Partial<WithdrawalRequestEntity>) {
  return useCursorList<WithdrawalRequestEntity>({
    queryKey: [KEY, 'list', filters],
    fetchPage: after =>
      withdrawalUseCase.executeGetPage({
        filters,
        orderBy: 'created_at',
        orderDirection: 'desc',
        limit: WITHDRAWALS_PAGE_SIZE,
        after
      })
  })
}

/** Total of withdrawal requests matching the equality filters (one aggregate read). */
export function useWithdrawalsCount(filters?: Partial<WithdrawalRequestEntity>) {
  return useQuery({
    queryKey: [KEY, 'count', filters],
    queryFn: () => withdrawalUseCase.executeCount({ filters }),
    staleTime: 30 * 1000
  })
}

export function useWithdrawalDetailViewModel(id: string | undefined) {
  const detail = useQuery<WithdrawalRequestEntity | null>({
    queryKey: [KEY, 'detail', id],
    queryFn: () => withdrawalUseCase.executeGetById(id!),
    enabled: !!id,
    staleTime: 30 * 1000
  })

  const earnings = useQuery<ReferralEarningEntity[]>({
    queryKey: [KEY, 'earnings', id],
    queryFn: () =>
      withdrawalUseCase.executeGetEarningsByIds(detail.data?.earning_ids ?? []),
    enabled: !!detail.data?.earning_ids?.length,
    staleTime: 60 * 1000
  })

  return {
    withdrawal: detail.data ?? null,
    earnings: earnings.data ?? [],
    isLoading: detail.isLoading || earnings.isLoading,
    error: detail.error ?? earnings.error,
    refetch: () => {
      detail.refetch()
      earnings.refetch()
    }
  }
}
