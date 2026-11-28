// viewModels/ApplicationViewModel.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useCursorList } from '@/hooks/useCursorList'
import { SEARCH_MIN_LENGTH } from '@rafaelpilartes/kandengue-shared/functions'
import { applicationUseCase } from '@/domain/usecases/applicationUseCase'
import { ApplicationEntity } from '@/core/entities/Application'
import type { ListResponseType } from '@/interfaces/IApiResponse'
import type { FieldPath } from '@/core/interfaces/IBaseRepository'
import { firebaseCollections } from '@/constants/firebaseCollections'
import { useMemo } from 'react'
import { withAudit } from '@/observability/audit'
import { toApplicationExportRows } from '@/utils/exportRows'

/**
 * Mutations, fetchers and helpers of applications — no list query, so a caller
 * that only acts does not fire a list read.
 */
export function useApplicationsActions() {
  const queryClient = useQueryClient()

  /** Buscar lista de usuários por field */
  const fetchAllApplicationsByField = async (
    field: FieldPath<ApplicationEntity>,
    value: any,
    limit?: number
  ) => {
    try {
      return await applicationUseCase.executeGetAllByField(field, value, limit)
    } catch (err) {
      console.error('Erro ao buscar usuários por campo:', err)
      return null
    }
  }

  /** Criar usuário */
  const createApplication = useMutation({
    mutationFn: (application: Omit<ApplicationEntity, 'id'>) =>
      withAudit(() => applicationUseCase.executeCreate(application), {
        action: 'create',
        module: 'applications',
        description: `Criou candidatura: ${application.first_name || ''} ${application.last_name || ''}`,
        target_type: 'application',
        target_label: application.email,
        new_data: application
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [firebaseCollections.applications.root]
      })
    }
  })

  /** Atualizar usuário */
  const updateApplication = useMutation({
    mutationFn: async ({
      id,
      application
    }: {
      id: string
      application: Partial<ApplicationEntity>
    }) => {
      const previous_data = await applicationUseCase
        .executeGetById(id)
        .catch(() => null)
      return withAudit(() => applicationUseCase.executeUpdate(id, application), {
        action: 'update',
        module: 'applications',
        description: `Atualizou candidatura - ID: ${id}`,
        target_id: id,
        target_type: 'application',
        previous_data: previous_data || undefined,
        new_data: application
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [firebaseCollections.applications.root]
      })
    }
  })

  /** Deletar usuário */
  const deleteApplication = useMutation({
    mutationFn: async (id: string) => {
      const previous_data = await applicationUseCase
        .executeGetById(id)
        .catch(() => null)
      return withAudit(() => applicationUseCase.executeDelete(id), {
        action: 'delete',
        module: 'applications',
        description: `Excluiu candidatura - ID: ${id}`,
        target_id: id,
        target_type: 'application',
        previous_data: previous_data || undefined,
        severity: 'critical'
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [firebaseCollections.applications.root]
      })
    }
  })

  /** Buscar usuário único (on-demand) */
  const fetchApplicationById = async (id: string) => {
    try {
      return await applicationUseCase.executeGetById(id)
    } catch (err) {
      console.error('Erro ao buscar usuário:', err)
      return null
    }
  }

  /** Buscar usuário único (on-demand) */
  const fetchApplicationByEmail = async (email: string) => {
    try {
      return await applicationUseCase.executeGetByEmail(email)
    } catch (err) {
      console.error('Erro ao buscar usuário:', err)
      return null
    }
  }

  /** Buscar application por field */
  const fetchOneApplicationByField = async (
    field: FieldPath<ApplicationEntity>,
    value: string
  ) => {
    try {
      return await applicationUseCase.executeGetOneByField(field, value)
    } catch (err) {
      console.error('Erro ao buscar usuario por campo:', err)
      return null
    }
  }

  return {

    fetchAllApplicationsByField,
    fetchOneApplicationByField,
    fetchApplicationByEmail,

    createApplication,
    updateApplication,
    deleteApplication,
    fetchApplicationById
  }
}

export function useApplicationsViewModel(
  limit?: number,
  offset?: number,
  searchTerm?: string,
  filters?: Partial<ApplicationEntity>
) {
  const actions = useApplicationsActions()

  const filtersKey = filters ? JSON.stringify(filters) : ''

  /** Buscar lista de usuários */
  const {
    data: applicationsResponse,
    isLoading: loading,
    error,
    refetch
  } = useQuery<ListResponseType<ApplicationEntity[]>>({
    queryKey: [
      firebaseCollections.applications.root,
      limit,
      offset,
      searchTerm,
      filtersKey
    ],
    queryFn: () =>
      applicationUseCase.executeGetAll(limit, offset, searchTerm, filters),
    staleTime: 1000 * 60 // cache 1min
  })

  const dataToExport = useMemo(
    () => toApplicationExportRows(applicationsResponse?.data ?? []),
    [applicationsResponse?.data]
  )

  return {
    ...actions,
    applications: applicationsResponse?.data ?? [],
    pagination: applicationsResponse?.pagination,
    isLoadingApplications: loading,
    error,
    refresh: refetch,
    dataToExport
  }
}

const APPLICATIONS_PAGE_SIZE = 20

/**
 * Cursor-paginated list of applications, newest first. `searchTerm` is the debounced
 * term: while a search is active the list is not read (the search hook is).
 */
export function useApplicationsList({
  filters,
  searchTerm = '',
  orderBy = 'created_at',
  enabled = true
}: {
  filters?: Partial<ApplicationEntity>
  searchTerm?: string
  orderBy?: keyof ApplicationEntity
  enabled?: boolean
} = {}) {
  const searching = searchTerm.trim().length >= SEARCH_MIN_LENGTH
  return useCursorList<ApplicationEntity>({
    queryKey: [firebaseCollections.applications.root, 'list', filters, orderBy],
    fetchPage: after =>
      applicationUseCase.executeGetPage({
        filters,
        orderBy,
        orderDirection: 'desc',
        limit: APPLICATIONS_PAGE_SIZE,
        after
      }),
    enabled: enabled && !searching
  })
}

/** Total of applications matching the equality filters (one aggregate read). */
export function useApplicationCount(filters?: Partial<ApplicationEntity>) {
  return useQuery({
    queryKey: [firebaseCollections.applications.root, 'count', filters],
    queryFn: () => applicationUseCase.executeCount({ filters }),
    staleTime: 1000 * 60
  })
}

/**
 * Top 10 matches by exact id or prefix of name/phone/email. The caller passes
 * the debounced term. Limitation: matching is by prefix, so a term that is the
 * start of the first name (or of the phone/email) finds it, a later word does not.
 */
export function useApplicationSearch(term: string, filters?: Partial<ApplicationEntity>) {
  return useQuery({
    queryKey: [firebaseCollections.applications.root, 'search', term, filters],
    queryFn: () => applicationUseCase.executeSearch(term, { filters, limit: 10 }),
    enabled: term.trim().length >= SEARCH_MIN_LENGTH,
    staleTime: 30_000
  })
}
