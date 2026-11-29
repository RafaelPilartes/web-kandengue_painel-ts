// viewModels/AuditLogViewModel.ts
import { useQuery } from '@tanstack/react-query'
import { auditService } from '@/observability/audit'
import { firebaseCollections } from '@/constants/firebaseCollections'
import { useCursorList } from '@/hooks/useCursorList'
import type { AuditLogInterface } from '@/interfaces/IAuditLog'

const AUDIT_PAGE_SIZE = 25

/**
 * Cursor-paginated audit entries, newest first, by equality filters
 * (module, action, severity, admin). There is no date or text filter: the
 * screen never offered one, and the old `startDate`/`endDate`/`searchTerm`
 * parameters were never read by the query.
 */
export function useAuditLogsList(filters?: Partial<AuditLogInterface>) {
  return useCursorList<AuditLogInterface>({
    queryKey: [firebaseCollections.auditLogs.root, 'list', filters],
    fetchPage: after =>
      auditService.getPage({ filters, limit: AUDIT_PAGE_SIZE, after })
  })
}

/** Total of audit entries matching the equality filters (one aggregate read). */
export function useAuditLogsCount(filters?: Partial<AuditLogInterface>) {
  return useQuery({
    queryKey: [firebaseCollections.auditLogs.root, 'count', filters],
    queryFn: () => auditService.count(filters),
    staleTime: 1000 * 30
  })
}
