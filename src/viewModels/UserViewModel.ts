// viewModels/UserViewModel.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useCursorList } from '@/hooks/useCursorList'
import { SEARCH_MIN_LENGTH } from '@rafaelpilartes/kandengue-shared/functions'
import { userUseCase } from '@/domain/usecases/userUseCase'
import { UserEntity } from '@/core/entities/User'
import type { ListResponseType } from '@/interfaces/IApiResponse'
import type { FieldPath } from '@/core/interfaces/IBaseRepository'
import { firebaseCollections } from '@/constants/firebaseCollections'
import { useMemo } from 'react'
import { withAudit } from '@/observability/audit'
import { toUserExportRows } from '@/utils/exportRows'

/**
 * Mutations, fetchers and helpers of users — no list query, so a caller
 * that only acts does not fire a list read.
 */
export function useUsersActions() {
  const queryClient = useQueryClient()

  /** Buscar lista de usuários por field */
  const fetchAllUsersByField = async (
    field: FieldPath<UserEntity>,
    value: any,
    limit?: number
  ) => {
    try {
      return await userUseCase.executeGetAllByField(field, value, limit)
    } catch (err) {
      console.error('Erro ao buscar usuários por campo:', err)
      return null
    }
  }

  /** Criar usuário */
  const createUser = useMutation({
    mutationFn: (user: Omit<UserEntity, 'id'>) =>
      withAudit(() => userUseCase.executeCreate(user), {
        action: 'create',
        module: 'passengers',
        description: `Criou passageiro: ${user.name} (${user.email || user.phone})`,
        target_type: 'user',
        target_label: user.name,
        new_data: user
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [firebaseCollections.users.root]
      })
    }
  })

  /** Atualizar usuário */
  const updateUser = useMutation({
    mutationFn: async ({
      id,
      user
    }: {
      id: string
      user: Partial<UserEntity>
    }) => {
      const previous_data = await userUseCase.executeGetById(id).catch(() => null)
      return withAudit(() => userUseCase.executeUpdate(id, user), {
        action: 'update',
        module: 'passengers',
        description: `Atualizou passageiro - ID: ${id}`,
        target_id: id,
        target_type: 'user',
        previous_data: previous_data || undefined,
        new_data: user
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [firebaseCollections.users.root]
      })
    }
  })

  /** Deletar usuário */
  const deleteUser = useMutation({
    mutationFn: async (id: string) => {
      const previous_data = await userUseCase.executeGetById(id).catch(() => null)
      return withAudit(() => userUseCase.executeDelete(id), {
        action: 'delete',
        module: 'passengers',
        description: `Excluiu passageiro - ID: ${id}`,
        target_id: id,
        target_type: 'user',
        previous_data: previous_data || undefined,
        severity: 'critical'
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [firebaseCollections.users.root]
      })
    }
  })

  /** Soft delete usuário (Firestore: status=deleted + Auth: removeUser) */
  const softDeleteUser = useMutation({
    mutationFn: async ({
      id,
      firebaseUid
    }: {
      id: string
      firebaseUid?: string
    }) => {
      const previous_data = await userUseCase.executeGetById(id).catch(() => null)
      return withAudit(() => userUseCase.executeSoftDelete(id, firebaseUid), {
        action: 'delete',
        module: 'passengers',
        description: `Soft-deletou passageiro - ID: ${id}`,
        target_id: id,
        target_type: 'user',
        previous_data: previous_data || undefined,
        severity: 'critical'
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [firebaseCollections.users.root]
      })
    }
  })

  /** Buscar usuário único (on-demand) */
  const fetchUserById = async (id: string) => {
    try {
      return await userUseCase.executeGetById(id)
    } catch (err) {
      console.error('Erro ao buscar usuário:', err)
      return null
    }
  }

  /** Buscar usuário único (on-demand) */
  const fetchUserByEmail = async (email: string) => {
    try {
      return await userUseCase.executeGetByEmail(email)
    } catch (err) {
      console.error('Erro ao buscar usuário:', err)
      return null
    }
  }

  /** Buscar user por field */
  const fetchOneUserByField = async (
    field: FieldPath<UserEntity>,
    value: string
  ) => {
    try {
      return await userUseCase.executeGetOneByField(field, value)
    } catch (err) {
      console.error('Erro ao buscar usuario por campo:', err)
      return null
    }
  }

  return {

    fetchAllUsersByField,
    fetchOneUserByField,
    fetchUserByEmail,

    createUser,
    updateUser,
    deleteUser,
    softDeleteUser,
    fetchUserById
  }
}

export function useUsersViewModel(
  limit?: number,
  offset?: number,
  searchTerm?: string,
  filters?: Partial<UserEntity>
) {
  const actions = useUsersActions()

  const filtersKey = filters ? JSON.stringify(filters) : ''

  /** Buscar lista de usuários */
  const {
    data: usersResponse,
    isLoading: loading,
    error,
    refetch
  } = useQuery<ListResponseType<UserEntity[]>>({
    queryKey: [
      firebaseCollections.users.root,
      limit,
      offset,
      searchTerm,
      filtersKey
    ],
    queryFn: () => userUseCase.executeGetAll(limit, offset, searchTerm, filters),
    staleTime: 1000 * 60 // cache 1min
  })

  const dataToExport = useMemo(
    () => toUserExportRows(usersResponse?.data ?? []),
    [usersResponse?.data]
  )

  return {
    ...actions,
    users: usersResponse?.data ?? [],
    pagination: usersResponse?.pagination,
    isLoadingUsers: loading,
    error,
    refresh: refetch,
    dataToExport
  }
}

const USERS_PAGE_SIZE = 20

/**
 * Cursor-paginated list of users, newest first. `searchTerm` is the debounced
 * term: while a search is active the list is not read (the search hook is).
 */
export function useUsersList({
  filters,
  searchTerm = '',
  orderBy = 'created_at',
  enabled = true
}: {
  filters?: Partial<UserEntity>
  searchTerm?: string
  orderBy?: keyof UserEntity
  enabled?: boolean
} = {}) {
  const searching = searchTerm.trim().length >= SEARCH_MIN_LENGTH
  return useCursorList<UserEntity>({
    queryKey: [firebaseCollections.users.root, 'list', filters, orderBy],
    fetchPage: after =>
      userUseCase.executeGetPage({
        filters,
        orderBy,
        orderDirection: 'desc',
        limit: USERS_PAGE_SIZE,
        after
      }),
    enabled: enabled && !searching
  })
}

/** Total of users matching the equality filters (one aggregate read). */
export function useUserCount(filters?: Partial<UserEntity>) {
  return useQuery({
    queryKey: [firebaseCollections.users.root, 'count', filters],
    queryFn: () => userUseCase.executeCount({ filters }),
    staleTime: 1000 * 60
  })
}

/**
 * Top 10 matches by exact id or prefix of name/phone/email. The caller passes
 * the debounced term. Limitation: matching is by prefix, so a term that is the
 * start of the first name (or of the phone/email) finds it, a later word does not.
 */
export function useUserSearch(term: string, filters?: Partial<UserEntity>) {
  return useQuery({
    queryKey: [firebaseCollections.users.root, 'search', term, filters],
    queryFn: () => userUseCase.executeSearch(term, { filters, limit: 10 }),
    enabled: term.trim().length >= SEARCH_MIN_LENGTH,
    staleTime: 30_000
  })
}
