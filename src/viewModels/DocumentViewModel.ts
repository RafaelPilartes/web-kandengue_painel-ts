// viewModels/DocumentViewModel.ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCursorList } from '@/hooks/useCursorList'
import { documentUseCase } from '@/domain/usecases/documentUseCase'
import { DocumentEntity } from '@/core/entities/Document'
import { firebaseCollections } from '@/constants/firebaseCollections'
import { withAudit } from '@/observability/audit'
import { filterDocsBy } from '@/helpers/documents'
import type { FieldPath } from '@/core/interfaces/IBaseRepository'

/**
 * Mutations, fetchers and helpers of documents — no list query, so a caller
 * that only acts does not fire a list read.
 */
export function useDocumentsActions() {
  const queryClient = useQueryClient()

  /** Buscar lista de documentos por field */
  const fetchAllDocumentsByField = async (
    field: FieldPath<DocumentEntity>,
    value: any,
    limit?: number
  ) => {
    try {
      return await documentUseCase.executeGetAllByField(field, value, limit)
    } catch (err) {
      console.error('Erro ao buscar documentos por campo:', err)
      return null
    }
  }

  /** Criar documento */
  const createDocument = useMutation({
    mutationFn: (document: Omit<DocumentEntity, 'id'>) =>
      withAudit(() => documentUseCase.executeCreate(document), {
        action: 'create',
        module: 'documents',
        description: `Criou documento: ${document.type}`,
        target_type: 'document',
        target_label: document.type,
        new_data: document
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [firebaseCollections.documents.root]
      })
    }
  })

  /**
   * The two decisions on a document, **through the API** (3.7).
   *
   * ⚠️ **No `withAudit`:** the routes write their own line in `auditLogs`, on
   * the server — with the document's owner, its type, the expiry and the
   * reason. `withAudit` from here gave a second entry for the same decision.
   *
   * ⚠️ **And a rejection requires a reason**, which goes to `feedback` — the
   * field the **driver** sees. The panel used to write
   * `{status: 'rejected'}` and never `feedback`: the driver got a "rejected"
   * with no idea what to fix.
   */
  const approveDocument = useMutation({
    mutationFn: ({ id, expiresAt }: { id: string; expiresAt?: Date }) =>
      documentUseCase.executeApprove(id, expiresAt),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [firebaseCollections.documents.root]
      })
    }
  })

  const rejectDocument = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      documentUseCase.executeReject(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [firebaseCollections.documents.root]
      })
    }
  })

  /** Atualizar documento */
  const updateDocument = useMutation({
    mutationFn: async ({
      id,
      document
    }: {
      id: string
      document: Partial<DocumentEntity>
    }) => {
      const previous_data = await documentUseCase.executeGetById(id).catch(() => null)
      return withAudit(() => documentUseCase.executeUpdate(id, document), {
        action: 'update',
        module: 'documents',
        description: `Atualizou documento - ID: ${id}`,
        target_id: id,
        target_type: 'document',
        previous_data: previous_data || undefined,
        new_data: document
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [firebaseCollections.documents.root]
      })
    }
  })

  /** Deletar documento */
  const deleteDocument = useMutation({
    mutationFn: async (id: string) => {
      const previous_data = await documentUseCase.executeGetById(id).catch(() => null)
      return withAudit(() => documentUseCase.executeDelete(id), {
        action: 'delete',
        module: 'documents',
        description: `Excluiu documento - ID: ${id}`,
        target_id: id,
        target_type: 'document',
        previous_data: previous_data || undefined,
        severity: 'critical'
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [firebaseCollections.documents.root]
      })
    }
  })

  /** Buscar documento único (on-demand) */
  const fetchDocumentById = async (id: string) => {
    try {
      return await documentUseCase.executeGetById(id)
    } catch (err) {
      console.error('Erro ao buscar documento:', err)
      return null
    }
  }

  /** Buscar document por field */
  const fetchOneDocumentsByField = async (
    field: FieldPath<DocumentEntity>,
    value: string
  ) => {
    try {
      return await documentUseCase.executeGetOneByField(field, value)
    } catch (err) {
      console.error('Erro ao buscar documento por campo:', err)
      return null
    }
  }

  return {

    fetchAllDocumentsByField,
    fetchOneDocumentsByField,
    fetchDocumentById,
    filterDocsBy,

    createDocument,
    approveDocument,
    rejectDocument,
    updateDocument,
    deleteDocument
  }
}



const DOCUMENTS_PAGE_SIZE = 20
/** One driver has a handful of documents: a single bounded read is enough. */
const DRIVER_DOCUMENTS_LIMIT = 50

export interface DocumentQueueFilters {
  status?: DocumentEntity['status']
  type?: DocumentEntity['type']
  /** Driver id; switches the query to the (user.id, created_at) index. */
  driverId?: string
}

const documentKeys = {
  list: (f: DocumentQueueFilters) => [firebaseCollections.documents.root, 'queue', f] as const,
  count: (f: DocumentQueueFilters) => [firebaseCollections.documents.root, 'queue-count', f] as const
}

/**
 * The "documents to validate" queue, newest first.
 *
 * - without a driver: `status [+ type] + created_at desc`, server side, with a
 *   cursor (the three composite indexes in `firestore.indexes.json`: status, status+type and type, each with created_at desc);
 * - with a driver: `user.id + created_at desc` (the index that already
 *   existed) and status/type are applied here, on the page read — one driver
 *   has few documents, so this saves two more indexes.
 */
export function useDocumentsList({ status, type, driverId }: DocumentQueueFilters) {
  const filters = driverId
    ? ({ 'user.id': driverId } as unknown as Partial<DocumentEntity>)
    : ({ status, type } as Partial<DocumentEntity>)

  const list = useCursorList<DocumentEntity>({
    queryKey: documentKeys.list({ status, type, driverId }),
    fetchPage: after =>
      documentUseCase.executeGetPage({
        filters,
        orderDirection: 'desc',
        limit: driverId ? DRIVER_DOCUMENTS_LIMIT : DOCUMENTS_PAGE_SIZE,
        after
      })
  })

  const items = driverId
    ? list.items.filter(
        doc => (!status || doc.status === status) && (!type || doc.type === type)
      )
    : list.items
  return { ...list, items }
}

/**
 * Server total for the queue filters. With a driver, the filters are only
 * equalities (user.id, status, type), which need no composite index.
 */
export function useDocumentsCount({ status, type, driverId }: DocumentQueueFilters) {
  return useQuery({
    queryKey: documentKeys.count({ status, type, driverId }),
    queryFn: () =>
      documentUseCase.executeCount({
        filters: (driverId
          ? { 'user.id': driverId, status, type }
          : { status, type }) as unknown as Partial<DocumentEntity>
      }),
    staleTime: 1000 * 60
  })
}
