// viewModels/AdminViewModel.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useCursorList } from '@/hooks/useCursorList'
import { SEARCH_MIN_LENGTH } from '@rafaelpilartes/kandengue-shared/functions'
import { AppError } from '@/domain/errors/AppError'
import { adminUseCase } from '@/domain/usecases/adminUseCase'
import { AdminEntity } from '@/core/entities/Admin'
import type { ListResponseType } from '@/interfaces/IApiResponse'
import type { FieldPath } from '@/core/interfaces/IBaseRepository'
import { firebaseCollections } from '@/constants/firebaseCollections'
import { useMemo } from 'react'
import { withAudit } from '@/observability/audit'
import { toAdminExportRows } from '@/utils/exportRows'

/**
 * Mutations, fetchers and helpers of admins — no list query, so a caller
 * that only acts does not fire a list read.
 */
export function useAdminsActions() {
  const queryClient = useQueryClient()

  /** Buscar admin por field */
  const fetchOneAdminByField = async (
    field: FieldPath<AdminEntity>,
    value: string
  ) => {
    try {
      return await adminUseCase.executeGetOneByField(field, value)
    } catch (err) {
      console.error('Erro ao buscar admin por campo:', err)
      return null
    }
  }

  /** Buscar lista de administradores por field */
  const fetchAllAdminsByField = async (
    field: FieldPath<AdminEntity>,
    value: any,
    limit?: number
  ) => {
    try {
      return await adminUseCase.executeGetAllByField(field, value, limit)
    } catch (err) {
      // Engolir o erro e devolver `null` faz o chamador concluir "não
      // existe" — e foi isso que o ecrã de login mostrou quando as regras
      // recusaram a leitura por falta de claim no token. Uma recusa não é
      // uma ausência: essa distingue-se, e sobe.
      if (err instanceof AppError && err.code === 'permission-denied') {
        throw err
      }
      console.error('Erro ao buscar administradores por campo:', err)
      return null
    }
  }

  /** Criar administrador */
  const createAdmin = useMutation({
    mutationFn: (admin: Omit<AdminEntity, 'id'>) =>
      withAudit(() => adminUseCase.executeCreate(admin), {
        action: 'create',
        module: 'admins',
        description: `Criou administrador: ${admin.name} (${admin.email})`,
        target_type: 'admin',
        target_label: admin.name,
        new_data: admin
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [firebaseCollections.admins.root]
      })
    }
  })

  /** Atualizar administrador */
  const updateAdmin = useMutation({
    mutationFn: async ({
      id,
      admin
    }: {
      id: string
      admin: Partial<AdminEntity>
    }) => {
      const previous_data = await adminUseCase.executeGetById(id).catch(() => null)
      return withAudit(() => adminUseCase.executeUpdate(id, admin), {
        action: 'update',
        module: 'admins',
        description: `Atualizou os dados do administrador - ID: ${id}`,
        target_id: id,
        target_type: 'admin',
        previous_data: previous_data || undefined,
        new_data: admin
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [firebaseCollections.admins.root]
      })
    }
  })

  /** Deletar administrador */
  const deleteAdmin = useMutation({
    mutationFn: async (id: string) => {
      const previous_data = await adminUseCase.executeGetById(id).catch(() => null)
      return withAudit(() => adminUseCase.executeDelete(id), {
        action: 'delete',
        module: 'admins',
        description: `Excluiu o administrador - ID: ${id}`,
        target_id: id,
        target_type: 'admin',
        previous_data: previous_data || undefined,
        severity: 'critical'
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [firebaseCollections.admins.root]
      })
    }
  })

  /** Buscar administrador único (on-demand) */
  const fetchAdminById = async (id: string) => {
    try {
      return await adminUseCase.executeGetById(id)
    } catch (err) {
      console.error('Erro ao buscar administrador:', err)
      return null
    }
  }

  /** Buscar administrador único (on-demand) */
  const fetchAdminByEmail = async (email: string) => {
    try {
      return await adminUseCase.executeGetByEmail(email)
    } catch (err) {
      console.error('Erro ao buscar administrador:', err)
      return null
    }
  }

  return {

    fetchAllAdminsByField,
    fetchOneAdminByField,
    fetchAdminByEmail,

    createAdmin,
    updateAdmin,
    deleteAdmin,
    fetchAdminById
  }
}

export function useAdminsViewModel(
  limit?: number,
  offset?: number,
  searchTerm?: string,
  filters?: Partial<AdminEntity>
) {
  const actions = useAdminsActions()

  const filtersKey = filters ? JSON.stringify(filters) : ''

  /** Buscar lista de administradores */
  const {
    data: adminsResponse,
    isLoading: loading,
    error,
    refetch
  } = useQuery<ListResponseType<AdminEntity[]>>({
    queryKey: [
      firebaseCollections.admins.root,
      limit,
      offset,
      searchTerm,
      filtersKey
    ],
    queryFn: () => adminUseCase.executeGetAll(limit, offset, searchTerm, filters),
    staleTime: 1000 * 60 // cache 1min
  })

  const dataToExport = useMemo(
    () => toAdminExportRows(adminsResponse?.data ?? []),
    [adminsResponse?.data]
  )

  return {
    ...actions,
    admins: adminsResponse?.data ?? [],
    pagination: adminsResponse?.pagination,
    isLoadingAdmins: loading,
    error,
    refresh: refetch,
    dataToExport
  }
}

const ADMINS_PAGE_SIZE = 20

/**
 * Cursor-paginated list of admins, newest first. `searchTerm` is the debounced
 * term: while a search is active the list is not read (the search hook is).
 */
export function useAdminsList({
  filters,
  searchTerm = '',
  orderBy = 'created_at',
  enabled = true
}: {
  filters?: Partial<AdminEntity>
  searchTerm?: string
  orderBy?: keyof AdminEntity
  enabled?: boolean
} = {}) {
  const searching = searchTerm.trim().length >= SEARCH_MIN_LENGTH
  return useCursorList<AdminEntity>({
    queryKey: [firebaseCollections.admins.root, 'list', filters, orderBy],
    fetchPage: after =>
      adminUseCase.executeGetPage({
        filters,
        orderBy,
        orderDirection: 'desc',
        limit: ADMINS_PAGE_SIZE,
        after
      }),
    enabled: enabled && !searching
  })
}

/** Total of admins matching the equality filters (one aggregate read). */
export function useAdminCount(filters?: Partial<AdminEntity>) {
  return useQuery({
    queryKey: [firebaseCollections.admins.root, 'count', filters],
    queryFn: () => adminUseCase.executeCount({ filters }),
    staleTime: 1000 * 60
  })
}

/**
 * Top 10 matches by exact id or prefix of name/phone/email. The caller passes
 * the debounced term. Limitation: matching is by prefix, so a term that is the
 * start of the first name (or of the phone/email) finds it, a later word does not.
 */
export function useAdminSearch(term: string, filters?: Partial<AdminEntity>) {
  return useQuery({
    queryKey: [firebaseCollections.admins.root, 'search', term, filters],
    queryFn: () => adminUseCase.executeSearch(term, { filters, limit: 10 }),
    enabled: term.trim().length >= SEARCH_MIN_LENGTH,
    staleTime: 30_000
  })
}
