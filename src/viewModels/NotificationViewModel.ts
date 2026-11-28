// viewModels/NotificationViewModel.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useCursorList } from '@/hooks/useCursorList'
import { notificationUseCase } from '@/domain/usecases/notificationUseCase'
import { NotificationEntity } from '@/core/entities/Notification'
import type { ListResponseType } from '@/interfaces/IApiResponse'
import { withAudit } from '@/observability/audit'
import type { FieldPath } from '@/core/interfaces/IBaseRepository'

/**
 * Mutations, fetchers and helpers of notifications — no list query, so a caller
 * that only acts does not fire a list read.
 */
export function useNotificationsActions() {
  const queryClient = useQueryClient()

  /** Buscar lista de notificações por field */
  const fetchAllNotificationsByField = async (
    field: FieldPath<NotificationEntity>,
    value: any,
    limit?: number
  ) => {
    try {
      return await notificationUseCase.executeGetAllByField(
        field,
        value,
        limit
      )
    } catch (err) {
      console.error('Erro ao buscar notificações por campo:', err)
      return null
    }
  }

  /** Criar notificação */
  const createNotification = useMutation({
    mutationFn: async (notification: Omit<NotificationEntity, 'id'>) => {
      // 1. Gravar na Firebase + Disparar Push via API (com auditoria cruzada)
      const createdDoc = await withAudit(
        () => notificationUseCase.executeCreateAndSendPush(notification),
        {
          action: 'create',
          module: 'notifications',
          description: `Criou notificação: ${notification.title}`,
          target_type: 'notification',
          target_label: notification.title,
          new_data: notification
        }
      )

      return createdDoc
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
    }
  })

  /*
   * Não há `updateNotification`: as regras passaram `notifications` a
   * `allow update: if false`. O que aqui estava não era chamado por nenhum
   * ecrã — e a regra antiga (`update: if autenticado()`) deixava qualquer
   * sessão reescrever qualquer notificação.
   */

  /**
   * Apaga pela API. Sem `withAudit`: o servidor escreve em `auditLogs` com o
   * conteúdo anterior, dentro da transacção que apaga.
   */
  const deleteNotification = useMutation({
    mutationFn: (id: string) => notificationUseCase.executeDelete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
    }
  })

  /** Buscar notificação único (on-demand) */
  const fetchNotificationById = async (id: string) => {
    try {
      return await notificationUseCase.executeGetById(id)
    } catch (err) {
      console.error('Erro ao buscar notificação:', err)
      return null
    }
  }

  /** Buscar notification por field */
  const fetchOneNotificationByField = async (
    field: FieldPath<NotificationEntity>,
    value: string
  ) => {
    try {
      return await notificationUseCase.executeGetOneByField(field, value)
    } catch (err) {
      console.error('Erro ao buscar notificações por campo:', err)
      return null
    }
  }

  return {

    fetchAllNotificationsByField,
    fetchOneNotificationByField,

    createNotification,
    deleteNotification,
    fetchNotificationById
  }
}

export function useNotificationsViewModel(
  limit?: number,
  offset?: number,
  searchTerm?: string,
  filters?: Partial<NotificationEntity>
) {
  const actions = useNotificationsActions()

  const filtersKey = filters ? JSON.stringify(filters) : ''

  /** Buscar lista de notificação */
  const {
    data: notificationsResponse,
    isLoading: loading,
    error,
    refetch
  } = useQuery<ListResponseType<NotificationEntity[]>>({
    queryKey: ['notifications', limit, offset, searchTerm, filtersKey],
    /*
     * The screen used to update only on a reload: there was no interval and
     * nothing listening. The same choice as the bell — polling the data the
     * screen already reads — for the same reason, which is in
     * `docs/decisions.md` of 2026-10-31.
     */
    refetchInterval: 30_000,
    queryFn: () =>
      notificationUseCase.executeGetAll(limit, offset, searchTerm, filters),
    staleTime: 1000 * 60 // cache 1min
  })

  return {
    ...actions,
    notifications: notificationsResponse?.data ?? [],
    pagination: notificationsResponse?.pagination,
    isLoadingNotifications: loading,
    error,
    refresh: refetch
  }
}

const NOTIFICATIONS_PAGE_SIZE = 20

/**
 * Cursor-paginated list of notifications, newest first, by equality filters.
 *
 * It polls every 30s (the same choice as the bell, `docs/decisions.md` of
 * 2026-10-31) but only while page 1 alone is loaded: refetching an infinite
 * query re-reads every loaded page, and once the admin has paged on, new
 * notifications are not what they are looking at.
 */
export function useNotificationsList({
  filters,
  orderBy = 'created_at',
  enabled = true
}: {
  filters?: Partial<NotificationEntity>
  orderBy?: keyof NotificationEntity
  enabled?: boolean
} = {}) {
  return useCursorList<NotificationEntity>({
    queryKey: ['notifications', 'list', filters, orderBy],
    fetchPage: after =>
      notificationUseCase.executeGetPage({
        filters,
        orderBy,
        orderDirection: 'desc',
        limit: NOTIFICATIONS_PAGE_SIZE,
        after
      }),
    enabled,
    refetchInterval: query =>
      (query.state.data?.pages.length ?? 0) <= 1 ? 30_000 : false
  })
}

/** Total of notifications matching the equality filters (one aggregate read). */
export function useNotificationsCount(filters?: Partial<NotificationEntity>) {
  return useQuery({
    queryKey: ['notifications', 'count', filters],
    queryFn: () => notificationUseCase.executeCount({ filters }),
    staleTime: 1000 * 60
  })
}
