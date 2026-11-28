// viewModels/WithdrawalViewModel.ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { firebaseCollections } from '@/constants/firebaseCollections'
import type { ListResponseType } from '@/interfaces/IApiResponse'
import type { WithdrawalStatus } from '@rafaelpilartes/kandengue-shared/types'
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

export function useWithdrawalsViewModel(filters?: {
  status?: WithdrawalStatus
}) {
  const actions = useWithdrawalsActions()

  const list = useQuery<ListResponseType<WithdrawalRequestEntity[]>>({
    queryKey: [KEY, 'list', filters?.status ?? 'all'],
    queryFn: () => withdrawalUseCase.executeGetAll(50, 0, filters),
    staleTime: 30 * 1000
  })

  const pendingCount = useQuery({
    queryKey: [KEY, 'count', 'pending'],
    queryFn: () => withdrawalUseCase.executeCountByStatus('pending'),
    staleTime: 30 * 1000
  })

  return {
    ...actions,
    withdrawals: list.data?.data ?? [],
    isLoading: list.isLoading,
    error: list.error,
    refetch: list.refetch,
    pendingCount: pendingCount.data ?? 0
  }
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
