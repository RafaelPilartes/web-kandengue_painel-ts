import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'

// Components
import { SelectSearchableCustom } from '@/components/selects/SelectSearchableCustom'
import { ListFooter } from '@/components/ListFooter'
import { ListPage } from '@/components/list/ListPage'
import { DataTable, type DataTableColumn } from '@/components/list/DataTable'
import { Button } from '@/components/ui/button'
import { useConfirm } from '@/hooks/useConfirm'
import { showToast } from '@/utils/toasts'
import { NotificationDetailDrawer } from './components/NotificationDetailDrawer'
import { ModalSendNotification } from './components/ModalSendNotification'

// ViewModel
import {
  useNotificationsActions,
  useNotificationsList,
  useNotificationsCount
} from '@/viewModels/NotificationViewModel'

// Types & Interfaces
import type { NotificationInterface } from '@/interfaces/INotification'
import {
  notificationTypeOptions,
  notificationCategoryOptions
} from '@/data/selectOption'
import TableRow from '@/components/table/TableRowNotification'
import { mapFirebaseError } from '@/helpers/mapFirebaseError'

export function NotificationsPage() {
  // Filtros. There is no search box: the old one matched a lowercased prefix
  // of `title`, and titles are mixed-case, so it never found anything. The
  // type and category filters are equality filters.
  const [filters, setFilters] = useState<Partial<NotificationInterface>>()

  const { deleteNotification } = useNotificationsActions()
  const confirm = useConfirm()
  const list = useNotificationsList({ filters })
  const { data: count } = useNotificationsCount(filters)
  const notifications = list.items
  const isLoadingNotifications = list.isLoading

  const [openItem, setOpenItem] = useState<NotificationInterface | null>(null)

  // Modal de Envio de Notificação
  const [modalSendNotificationIsOpen, setModalSendNotificationIsOpen] =
    useState(false)

  // Excluir Notificação
  /** Resolves `true` only when the notification was deleted, so the drawer can close. */
  async function handleDeleteNotification(item: NotificationInterface): Promise<boolean> {
    const confirmed = await confirm({
      title: `Eliminar a notificação "${item.title}"?`,
      description:
        'A notificação deixa de aparecer na lista. Quem já a recebeu continua a vê-la. Esta acção não se pode desfazer.',
      confirmLabel: 'Eliminar notificação',
      tone: 'danger'
    })
    if (!confirmed) return false

    try {
      await deleteNotification.mutateAsync(item.id as string)
      showToast('success', 'Notificação eliminada.')
      return true
    } catch (error) {
      const message = mapFirebaseError(error)
      showToast(
        'error',
        `Não foi possível eliminar a notificação. ${String(message)}`
      )
      return false
    }
  }

  // Rows da tabela
  const rowsTable = useMemo(
    () =>
      notifications?.map(item => (
        <TableRow
          key={item.id}
          rowItem={item}
          handleDeleteRow={handleDeleteNotification}
          onOpen={setOpenItem}
        />
      )),
    [notifications]
  )

  const columns: DataTableColumn[] = [
    { key: 'title', header: 'Título', width: 'min-w-[12rem]', mobile: 'title' },
    { key: 'message', header: 'Mensagem', width: 'min-w-[16rem]', mobile: 'hide' },
    { key: 'type', header: 'Tipo', width: 'min-w-[7rem]', mobile: 'meta' },
    { key: 'category', header: 'Destinatários', width: 'min-w-[8rem]', mobile: 'meta' },
    { key: 'sentAt', header: 'Enviada em', width: 'min-w-[8rem]', mobile: 'meta' },
    { key: 'actions', header: 'Acções', srOnly: true, width: 'w-[4rem]', mobile: 'actions' }
  ]

  const isFiltered = !!(filters?.type || filters?.category)

  return (
    <>
      <ListPage
        header={{
          title: 'Notificações',
          description:
            'Envie avisos aos passageiros, motoristas e administradores e consulte o que já foi enviado.',
          breadcrumbs: [{ label: 'Notificações' }]
        }}
        filters={
          <>
            <div className="w-full min-w-[12rem] max-w-[16rem]">
              <SelectSearchableCustom
                name="type"
                label="Tipo"
                options={notificationTypeOptions}
                onOptionChange={e =>
                  setFilters(prev => ({
                    ...prev,
                    type: e as NotificationInterface['type']
                  }))
                }
              />
            </div>
            <div className="w-full min-w-[12rem] max-w-[16rem]">
              <SelectSearchableCustom
                name="category"
                label="Destinatários"
                options={notificationCategoryOptions}
                onOptionChange={e => {
                  setFilters(prev => ({
                    ...prev,
                    category: e as NotificationInterface['category']
                  }))
                }}
              />
            </div>
          </>
        }
        primaryAction={
          <Button
            icon={<Plus size={16} aria-hidden="true" />}
            onClick={() => setModalSendNotificationIsOpen(true)}
          >
            Enviar notificação
          </Button>
        }
        footer={
          <ListFooter
            count={count}
            searching={false}
            hasMore={!!list.hasNextPage}
            loadingMore={list.isFetchingNextPage}
            onLoadMore={() => list.fetchNextPage()}
          />
        }
      >
        <DataTable
          columns={columns}
          caption="Lista de notificações"
          state={{
            isLoading: isLoadingNotifications,
            isError: !!list.error,
            onRetry: () => void list.refetch(),
            isEmpty: notifications.length === 0
          }}
          empty={
            isFiltered
              ? {
                  title: 'Nenhuma notificação corresponde aos filtros',
                  description: 'Experimente outro tipo ou outros destinatários.',
                  filtered: true
                }
              : {
                  title: 'Ainda não há notificações',
                  description: 'As notificações enviadas aparecem aqui.',
                  action: (
                    <Button
                      icon={<Plus size={16} aria-hidden="true" />}
                      onClick={() => setModalSendNotificationIsOpen(true)}
                    >
                      Enviar notificação
                    </Button>
                  )
                }
          }
        >
          {rowsTable}
        </DataTable>
      </ListPage>

      {openItem && (
        <NotificationDetailDrawer
          item={openItem}
          onClose={() => setOpenItem(null)}
          onDelete={handleDeleteNotification}
        />
      )}

      {/* Modal de Envio de Notificação */}
      {modalSendNotificationIsOpen && (
        <ModalSendNotification
          isOpen={modalSendNotificationIsOpen}
          setIsOpen={setModalSendNotificationIsOpen}
        />
      )}
    </>
  )
}
