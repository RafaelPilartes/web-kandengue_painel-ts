// viewModels/AuditLogViewModel.ts
import { useQuery } from '@tanstack/react-query'
import { auditService } from '@/observability/audit'
import { firebaseCollections } from '@/constants/firebaseCollections'
import type { AuditLogInterface, AuditModule } from '@/interfaces/IAuditLog'
import type { LogActionType } from '@/types/enum'
import type { ListResponseType } from '@/interfaces/IApiResponse'
import { useMemo } from 'react'
import { toAuditLogExportRows } from '@/utils/exportRows'

export function useAuditLogViewModel(
  limit?: number,
  offset?: number,
  filters?: {
    admin_id?: string
    module?: AuditModule
    action?: LogActionType
    severity?: string
    startDate?: Date
    endDate?: Date
    searchTerm?: string
  }
) {
  const filtersKey = filters ? JSON.stringify(filters) : ''

  const {
    data: logsResponse,
    isLoading,
    error,
    refetch
  } = useQuery<ListResponseType<AuditLogInterface[]>>({
    queryKey: [firebaseCollections.auditLogs.root, limit, offset, filtersKey],
    queryFn: () => auditService.getAll(limit, offset, filters),
    staleTime: 1000 * 30 // 30s cache
  })

  const dataToExport = useMemo(
    () => toAuditLogExportRows(logsResponse?.data ?? []),
    [logsResponse?.data]
  )

  return {
    logs: logsResponse?.data ?? [],
    pagination: logsResponse?.pagination,
    isLoading,
    error,
    refresh: refetch,
    dataToExport
  }
}
