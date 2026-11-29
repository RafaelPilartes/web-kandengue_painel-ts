// viewModels/WalletViewModel.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useCursorList } from '@/hooks/useCursorList'
import { SEARCH_MIN_LENGTH } from '@rafaelpilartes/kandengue-shared/functions'
import { walletUseCase } from '@/domain/usecases/walletUseCase'
import { WalletEntity } from '@/core/entities/Wallet'
import type { FieldPath } from '@/core/interfaces/IBaseRepository'
import { firebaseCollections } from '@/constants/firebaseCollections'

/**
 * Mutations, fetchers and helpers of wallets — no list query, so a caller
 * that only acts does not fire a list read.
 */
export function useWalletsActions() {
  const queryClient = useQueryClient()

  /** Criar carteira — no servidor, com auditoria dentro da transacção */
  const createWallet = useMutation({
    mutationFn: (input: {
      user_id: string
      user: { id: string; firebase_uid: string; [key: string]: unknown }
      initial_balance: number
      currency: string
      status: string
      reason?: string
    }) => walletUseCase.executeCreateViaApi(input),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [firebaseCollections.wallets.root]
      })
    }
  })

  /** Activar/desactivar carteira — auditado dentro da transacção da API */
  const setWalletStatus = useMutation({
    mutationFn: ({
      walletId,
      status,
      reason
    }: {
      walletId: string
      status: 'active' | 'inactive'
      reason?: string
    }) => walletUseCase.executeSetStatus(walletId, status, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [firebaseCollections.wallets.root]
      })
    }
  })

  /** Buscar carteira único (on-demand) */
  const fetchWalletById = async (id: string) => {
    try {
      return await walletUseCase.executeGetById(id)
    } catch (err) {
      console.error('Erro ao buscar carteira:', err)
      return null
    }
  }

  /** Buscar wallet por field */
  const fetchOneWalletByField = async (
    field: FieldPath<WalletEntity>,
    value: string
  ) => {
    try {
      return await walletUseCase.executeGetOneByField(field, value)
    } catch (err) {
      console.error('Erro ao buscar carteira por campo:', err)
      return null
    }
  }

  return {

    fetchOneWalletByField,

    createWallet,
    setWalletStatus,
    fetchWalletById
  }
}

const WALLETS_PAGE_SIZE = 20

/**
 * One cursor page of wallets, newest first. The list and the xlsx export share it,
 * so the exported file follows exactly the filters the screen shows.
 */
export function fetchWalletsPage({
  filters,
  orderBy = 'created_at',
  limit = WALLETS_PAGE_SIZE,
  after
}: {
  filters?: Partial<WalletEntity>
  orderBy?: keyof WalletEntity
  limit?: number
  after?: string
}) {
  return walletUseCase.executeGetPage({
    filters,
    orderBy,
    orderDirection: 'desc',
    limit,
    after
  })
}

/** Cursor-paginated list of wallets, newest first, by equality filters. */
export function useWalletsList({
  filters,
  orderBy = 'created_at',
  enabled = true
}: {
  filters?: Partial<WalletEntity>
  orderBy?: keyof WalletEntity
  enabled?: boolean
} = {}) {
  return useCursorList<WalletEntity>({
    queryKey: [firebaseCollections.wallets.root, 'list', filters, orderBy],
    fetchPage: after => fetchWalletsPage({ filters, orderBy, after }),
    enabled
  })
}

/** Total of wallets matching the equality filters (one aggregate read). */
export function useWalletsCount(filters?: Partial<WalletEntity>) {
  return useQuery({
    queryKey: [firebaseCollections.wallets.root, 'count', filters],
    queryFn: () => walletUseCase.executeCount({ filters }),
    staleTime: 1000 * 60
  })
}

/** Wallet search is by exact wallet id: resolves to the one wallet, or none. */
export function useWalletIdSearch(term: string) {
  const id = term.trim()
  return useQuery({
    queryKey: [firebaseCollections.wallets.root, 'byId', id],
    queryFn: async () => {
      const wallet = await walletUseCase.executeGetById(id)
      return wallet ? [wallet] : []
    },
    enabled: id.length >= SEARCH_MIN_LENGTH && !id.includes('/'),
    staleTime: 30_000
  })
}
