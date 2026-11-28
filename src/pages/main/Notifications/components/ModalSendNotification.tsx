import { Button } from '@/components/ui/button'
import { AppModal } from '@/components/modal/AppModal'
// src/components/modals/ModalSendNotification.tsx
import { useState } from 'react'

import {
  EntitySearchSelect,
  type Entity
} from '@/components/selects/EntitySearchSelect'
import { SelectCustom } from '@/components/selects/SelectCustom'
import type { NotificationCategory, NotificationType } from '@/types/enum'
import { InputLabelSimple } from '@/components/input/InputLabelSimple'
import { TextAreaLabelSimple } from '@/components/input/TextAreaLabelSimple'
import {
  notificationTypeOptions,
  notificationCategoryOptions
} from '@/data/selectOption'
import type { UserInterface } from '@/interfaces/IUser'
import { userUseCase } from '@/domain/usecases/userUseCase'
import { driverUseCase } from '@/domain/usecases/driverUseCase'
import { adminUseCase } from '@/domain/usecases/adminUseCase'
import { showToast } from '@/utils/toasts' // se existir
import { useNotificationsActions } from '@/viewModels/NotificationViewModel'
import type { NotificationInterface } from '@/interfaces/INotification'
import { mapFirebaseError } from '@/helpers/mapFirebaseError'

interface ModalSendNotificationProps {
  isOpen: boolean
  setIsOpen: (isOpen: boolean) => void
  /** opcional: callback para enviar a notificação (integração com VM/API) */
  // onSend: UseMutationResult<NotificationEntity, Error, Omit<NotificationEntity, "id">, unknown>
}

/** The collection each notification category addresses. */
const CATEGORY_ENTITY: Partial<Record<NotificationCategory, Entity>> = {
  passenger: 'users',
  driver: 'drivers',
  admin: 'admins'
}

/** The payload carries the whole document, so it is read in full by id. */
const loadFullEntity = (entity: Entity, id: string) =>
  entity === 'users'
    ? userUseCase.executeGetById(id)
    : entity === 'drivers'
      ? driverUseCase.executeGetById(id)
      : adminUseCase.executeGetById(id)

export function ModalSendNotification({
  isOpen,
  setIsOpen
}: ModalSendNotificationProps) {
  const [title, setTitle] = useState<string>('')
  const [message, setMessage] = useState<string>('')
  const [type, setType] = useState<NotificationType>('ride')
  const [category, setCategory] = useState<NotificationCategory>('all')
  const [specificUser, setSpecificUser] = useState<boolean>(false)

  // Selected: only the id is kept; the full document is read when sending.
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null)

  const { createNotification } = useNotificationsActions()

  // Fecha modal e limpa estado
  const handleCloseModal = () => {
    setIsOpen(false)
    setTitle('')
    setMessage('')
    setType('ride')
    setCategory('all')
    setSpecificUser(false)
    setSelectedUserId(null)
  }

  // Toggle specific user: se categoria é 'all', bloquear ativação
  const handleSpecificUserChange = (value: boolean) => {
    if (category == 'all') {
      // não permite escolher usuário específico quando category === 'all'
      showToast?.(
        'error',
        'Escolha uma categoria específica antes de selecionar um usuário.'
      )
      return
    }
    setSpecificUser(value)
    if (!value) setSelectedUserId(null)
  }

  // Changing the category invalidates the person picked for the old one.
  const handleCategoryChange = (next: NotificationCategory) => {
    setCategory(next)
    setSelectedUserId(null)
    if (next === 'all') setSpecificUser(false)
  }

  // Envio
  const handleSendNotification = async () => {
    if (!title.trim() || !message.trim()) {
      showToast?.('error', 'Preencha título e mensagem.')
      return
    }
    if (specificUser && !selectedUserId) {
      showToast?.('error', 'Selecione um usuário específico.')
      return
    }
    if (category === 'all' && specificUser) {
      showToast?.(
        'error',
        'Não é possível selecionar usuário quando a categoria é "Todos".'
      )
      return
    }

    const userRole =
      category === 'all' || category === 'admin' ? undefined : category

    let selectedUser: UserInterface | undefined
    if (specificUser && selectedUserId) {
      const entity = CATEGORY_ENTITY[category]
      selectedUser = entity
        ? ((await loadFullEntity(entity, selectedUserId)) ?? undefined)
        : undefined
      if (!selectedUser) {
        showToast?.('error', 'Não foi possível carregar o utilizador escolhido.')
        return
      }
    }

    const payload: Omit<NotificationInterface, 'id'> = {
      title: title.trim(),
      message: message.trim(),
      type,
      category,
      specific_user: specificUser,
      user: specificUser ? selectedUser : undefined,
      user_id: specificUser ? selectedUser?.id : undefined,
      user_role: userRole,
      is_read: false,
      sent: false
    }

    console.log('payload =>', payload)

    try {
      await createNotification.mutateAsync(payload)

      showToast?.('success', 'Notificação enviada com sucesso.')

      // fecha modal após envio
      handleCloseModal()
    } catch (err) {
      console.error('Erro ao enviar notificação:', err)
      const message = mapFirebaseError(err)

      showToast('error', `Erro ao enviar notificação, ${String(message)}`)
      showToast?.('error', 'Erro ao enviar notificação.')
    }
  }

  return (
    <AppModal
      isOpen={isOpen}
      onClose={handleCloseModal}
      title="Enviar notificação"
      footer={
        <>
          <Button variant="secondary" onClick={handleCloseModal}>
            Cancelar
          </Button>
          <Button
            onClick={handleSendNotification}
            loading={createNotification.isPending}
          >
            Enviar
          </Button>
        </>
      }
    >
          <div className="w-full flex flex-col justify-center items-center gap-6">
            {/* Título */}
            <div className="w-full">
              <InputLabelSimple
                htmlFor="title"
                label="Título"
                value={title}
                onChange={v => setTitle(v)}
                type="text"
                placeholder="Digite o título da notificação"
                required
              />
            </div>

            {/* Mensagem */}
            <div className="w-full">
              <TextAreaLabelSimple
                htmlFor="message"
                label="Mensagem"
                value={message}
                onChange={v => setMessage(v)}
                placeholder="Digite a mensagem da notificação"
              />
            </div>

            <div className="w-full flex flex-row gap-4">
              <SelectCustom
                label="Tipo"
                options={notificationTypeOptions}
                selectedValue={type}
                onChange={val => setType(val as NotificationType)}
              />

              <SelectCustom
                label="Categoria"
                options={notificationCategoryOptions}
                selectedValue={category}
                onChange={val => handleCategoryChange(val as NotificationCategory)}
              />
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="specificUser"
                checked={specificUser}
                onChange={() => {
                  handleSpecificUserChange(!specificUser)
                }}
                className="h-4 w-4 cursor-pointer rounded border-gray-400 text-primary-200 focus:ring-2 focus:ring-primary-200 dark:border-gray-500 dark:bg-baseBgDark"
              />
              <label
                htmlFor="specificUser"
                className="text-dark dark:text-light"
              >
                Enviar para um usuário específico
              </label>
            </div>

            {specificUser && CATEGORY_ENTITY[category] && (
              <div className="w-full">
                <EntitySearchSelect
                  // A new category starts a new search.
                  key={category}
                  id="user"
                  label="Selecionar Usuário"
                  entity={CATEGORY_ENTITY[category]!}
                  value={selectedUserId}
                  onChange={ids => setSelectedUserId(ids[0] ?? null)}
                />
              </div>
            )}
          </div>
    </AppModal>
  )
}
