import { Trash2 } from 'lucide-react'
import { AppModal } from '@/components/modal/AppModal'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/ui/status-badge'
import type { NotificationInterface } from '@/interfaces/INotification'
import { formatDateTimeFromFirestore } from '@/utils/date'

/**
 * Read-only detail of a sent notification: the full message the list only
 * previews. Deleting keeps its confirmation, owned by the list page.
 */
export function NotificationDetailDrawer({
  item,
  onClose,
  onDelete
}: {
  item: NotificationInterface
  onClose: () => void
  /** Resolves `true` when deleted; a cancelled confirm or a failure keeps the drawer open. */
  onDelete: (item: NotificationInterface) => Promise<boolean>
}) {
  const sentAt = formatDateTimeFromFirestore(item.created_at as any)

  return (
    <AppModal
      isOpen
      onClose={onClose}
      variant="drawer"
      size="md"
      title={item.title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Fechar
          </Button>
          <Button
            variant="danger"
            className="mr-auto"
            icon={<Trash2 size={16} aria-hidden="true" />}
            onClick={async () => {
              if (await onDelete(item)) onClose()
            }}
          >
            Eliminar notificação
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap gap-2">
          <StatusBadge domain="notificationType" value={item.type} />
          <StatusBadge domain="notificationCategory" value={item.category} />
        </div>

        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-dark dark:text-light">
            Mensagem
          </h3>
          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-dark dark:text-light">
            {item.message}
          </p>
        </section>

        <dl className="grid grid-cols-[7rem_1fr] gap-x-4 gap-y-2.5 text-sm">
          <dt className="text-gray-500 dark:text-gray-400">Enviada em</dt>
          <dd className="text-dark dark:text-light">
            {sentAt.date} {sentAt.time}
          </dd>
          {item.user?.name && (
            <>
              <dt className="text-gray-500 dark:text-gray-400">Destinatário</dt>
              <dd className="text-dark dark:text-light">{item.user.name}</dd>
            </>
          )}
        </dl>
      </div>
    </AppModal>
  )
}
