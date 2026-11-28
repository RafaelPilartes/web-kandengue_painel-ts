// viewModels/WalletTopupRequestViewModel.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useCursorList } from '@/hooks/useCursorList'
import { SEARCH_MIN_LENGTH } from '@rafaelpilartes/kandengue-shared/functions'
import { walletTopupRequestUseCase } from '@/domain/usecases/walletTopupRequestUseCase'
import { WalletTopupRequestEntity } from '@/core/entities/WalletTopupRequest'
import type { AnyOfClause, FieldPath } from '@/core/interfaces/IBaseRepository'
import { firebaseCollections } from '@/constants/firebaseCollections'
import { withAudit } from '@/observability/audit'
import { rangeKey, type DateRange } from '@/utils/dateRange'

/**
 * Mutations, fetchers and helpers of wallettopuprequests — no list query, so a caller
 * that only acts does not fire a list read.
 */
export function useWalletTopupRequestsActions() {
  const queryClient = useQueryClient()

  /** Criar carteira */
  const createWalletTopupRequest = useMutation({
    mutationFn: (walletTopupRequest: Omit<WalletTopupRequestEntity, 'id'>) =>
      withAudit(() => walletTopupRequestUseCase.executeCreate(walletTopupRequest), {
        action: 'create',
        module: 'topup_requests',
        description: `Criou solicitação de recarga no valor de ${walletTopupRequest.amount}`,
        target_type: 'topup_request',
        new_data: walletTopupRequest
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [firebaseCollections.requests.root]
      })
    }
  })

  /** Atualizar carteira */
  const updateWalletTopupRequest = useMutation({
    mutationFn: async ({
      id,
      walletTopupRequest
    }: {
      id: string
      walletTopupRequest: Partial<WalletTopupRequestEntity>
    }) => {
      const previous_data = await walletTopupRequestUseCase
        .executeGetById(id)
        .catch(() => null)
      return await withAudit(
        () => walletTopupRequestUseCase.executeUpdate(id, walletTopupRequest),
        {
          action: 'update',
          module: 'topup_requests',
          description: `Atualizou solicitação de recarga - ID: ${id}`,
          target_id: id,
          target_type: 'topup_request',
          previous_data: previous_data || undefined,
          new_data: walletTopupRequest
        }
      )
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [firebaseCollections.requests.root]
      })
    }
  })

  /** Deletar carteira */
  const deleteWalletTopupRequest = useMutation({
    mutationFn: async (id: string) => {
      const previous_data = await walletTopupRequestUseCase
        .executeGetById(id)
        .catch(() => null)
      return withAudit(() => walletTopupRequestUseCase.executeDelete(id), {
        action: 'delete',
        module: 'topup_requests',
        description: `Excluiu solicitação de recarga - ID: ${id}`,
        target_id: id,
        target_type: 'topup_request',
        previous_data: previous_data || undefined,
        severity: 'critical'
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [firebaseCollections.requests.root]
      })
    }
  })

  /**
   * Aprova e credita numa só chamada ao servidor. Sem `withAudit`: a API
   * escreve em `walletAuditLogs` dentro da própria transacção, e esse registo
   * não pode existir sem o movimento de dinheiro.
   */
  const approveTopup = useMutation({
    mutationFn: (id: string) => walletTopupRequestUseCase.executeApproveTopup(id),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [firebaseCollections.requests.root]
      })
    }
  })

  /**
   * Rejeita no servidor, com motivo. Sem `withAudit`, pela mesma razão do
   * `approveTopup`: a API escreve em `walletAuditLogs` e esse registo é o
   * único que conta. A versão anterior escrevia o estado em `topupRequests`
   * pelo cliente e auditava-o do cliente.
   */
  const rejectTopup = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      walletTopupRequestUseCase.executeRejectTopup(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [firebaseCollections.requests.root]
      })
    }
  })

  /** Buscar carteira único (on-demand) */
  const fetchWalletTopupRequestById = async (id: string) => {
    try {
      return await walletTopupRequestUseCase.executeGetById(id)
    } catch (err) {
      console.error('Erro ao buscar solicitação:', err)
      return null
    }
  }

  /** Buscar walletTopupRequest por field */
  const fetchOneWalletTopupByField = async (
    field: FieldPath<WalletTopupRequestEntity>,
    value: string
  ) => {
    try {
      return await walletTopupRequestUseCase.executeGetOneByField(field, value)
    } catch (err) {
      console.error('Erro ao buscar solicitação por campo:', err)
      return null
    }
  }

  return {

    fetchOneWalletTopupByField,

    createWalletTopupRequest,
    updateWalletTopupRequest,
    deleteWalletTopupRequest,
    fetchWalletTopupRequestById,
    approveTopup,
    rejectTopup
  }
}

const TOPUPS_PAGE_SIZE = 20
const TOPUP_SEARCH_LIMIT = 10

/**
 * One cursor page of top-up requests, newest first. The list and the xlsx
 * export share it, so the exported file follows exactly the screen's filters.
 */
export function fetchWalletTopupRequestsPage({
  filters,
  anyOf,
  range,
  orderBy = 'created_at',
  limit = TOPUPS_PAGE_SIZE,
  after
}: {
  filters?: Partial<WalletTopupRequestEntity>
  anyOf?: AnyOfClause
  range?: DateRange
  orderBy?: keyof WalletTopupRequestEntity
  limit?: number
  after?: string
}) {
  return walletTopupRequestUseCase.executeGetPage({
    filters,
    anyOf,
    range,
    orderBy,
    orderDirection: 'desc',
    limit,
    after
  })
}

/** Cursor-paginated list of top-up requests, newest first, by equality filters. */
export function useWalletTopupRequestsList({
  filters,
  anyOf,
  range,
  orderBy = 'created_at',
  enabled = true
}: {
  filters?: Partial<WalletTopupRequestEntity>
  anyOf?: AnyOfClause
  range?: DateRange
  orderBy?: keyof WalletTopupRequestEntity
  enabled?: boolean
} = {}) {
  return useCursorList<WalletTopupRequestEntity>({
    queryKey: [
      firebaseCollections.requests.root,
      'list',
      filters,
      orderBy,
      anyOf,
      rangeKey(range)
    ],
    fetchPage: after =>
      fetchWalletTopupRequestsPage({ filters, anyOf, range, orderBy, after }),
    enabled
  })
}

/** Total of top-up requests matching the equality filters (one aggregate read). */
export function useWalletTopupRequestsCount(
  filters?: Partial<WalletTopupRequestEntity>,
  clauses: { anyOf?: AnyOfClause; range?: DateRange } = {},
  enabled = true
) {
  return useQuery({
    queryKey: [
      firebaseCollections.requests.root,
      'count',
      filters,
      clauses.anyOf,
      rangeKey(clauses.range)
    ],
    queryFn: () =>
      walletTopupRequestUseCase.executeCount({ filters, ...clauses }),
    staleTime: 1000 * 60,
    enabled
  })
}

/**
 * Prefix search on `phone_number` (the Unitel payer phone) through the DAO's
 * `searchTerm` path: top 10, ordered by phone, no next page. The caller passes
 * the debounced term.
 */
export function useWalletTopupRequestsSearch(
  term: string,
  filters?: Partial<WalletTopupRequestEntity>
) {
  const trimmed = term.trim()
  return useQuery({
    queryKey: [firebaseCollections.requests.root, 'search', trimmed, filters],
    queryFn: async () =>
      (
        await walletTopupRequestUseCase.executeGetPage({
          filters,
          searchTerm: trimmed,
          limit: TOPUP_SEARCH_LIMIT
        })
      ).data,
    enabled: trimmed.length >= SEARCH_MIN_LENGTH,
    staleTime: 30_000
  })
}
