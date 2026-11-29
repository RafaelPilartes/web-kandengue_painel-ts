import { ADMIN_PERMISSION_LABELS } from '@rafaelpilartes/kandengue-shared/constants'
import { isSensitiveProfile } from '@rafaelpilartes/kandengue-shared/functions'
import type { AdminPermission } from '@rafaelpilartes/kandengue-shared/types'
import { useState } from 'react'
import { AppModal } from '@/components/modal/AppModal'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useConfirm } from '@/hooks/useConfirm'
import type {
  DepartmentRow,
  ProfileRow
} from '@/modules/Api/rest/adminAccess.dao'
import { showToast } from '@/utils/toasts'
import { useProfileMutations } from '@/viewModels/AccessViewModel'
import { PermissionList } from './PermissionList'

/**
 * The detail of one profile, and the form that edits it.
 *
 * ── What a profile is, and why the checkboxes are bounded ──
 * A department holds the permissions that EXIST in it; a profile is a named
 * subset of them, and an admin gets a profile. So this screen can only offer
 * what the department has — the API refuses the rest with
 * `PERMISSION_OUTSIDE_DEPARTMENT`, and offering a checkbox that would come back
 * 400 is worse than not offering it.
 *
 * Narrow the department and a profile keeps the permission written down but
 * stops granting it: `resolveAdminAccess` intersects. The list below says so
 * out loud rather than hiding it.
 */
export function ProfileDetailDrawer({
  department,
  profile,
  onClose,
  onEdit
}: {
  department: DepartmentRow
  profile: ProfileRow
  onClose: () => void
  onEdit: () => void
}) {
  const { update } = useProfileMutations(department.id)
  const confirm = useConfirm()
  const outside = profile.permissions.filter(
    p => !department.permissions.includes(p)
  )
  const people = `${profile.member_count} ${
    profile.member_count === 1 ? 'pessoa' : 'pessoas'
  }`

  async function toggleActive() {
    const deactivating = profile.active
    const ok = await confirm({
      title: deactivating
        ? `Desactivar o perfil "${profile.name}"?`
        : `Activar o perfil "${profile.name}"?`,
      description: deactivating
        ? `${people} com este perfil ${
            profile.member_count === 1 ? 'perde' : 'perdem'
          } as permissões que ele dá.`
        : `${people} com este perfil ${
            profile.member_count === 1 ? 'volta' : 'voltam'
          } a ter as permissões que ele dá.`,
      confirmLabel: deactivating ? 'Desactivar perfil' : 'Activar perfil',
      tone: deactivating ? 'danger' : 'primary'
    })
    if (!ok) return
    try {
      await update.mutateAsync({
        profileId: profile.id,
        values: { active: !profile.active }
      })
      showToast(
        'success',
        deactivating
          ? `Perfil "${profile.name}" desactivado.`
          : `Perfil "${profile.name}" activado.`
      )
    } catch (err) {
      showToast('error', (err as Error).message)
    }
  }

  return (
    <AppModal
      isOpen
      onClose={onClose}
      variant="drawer"
      size="md"
      title={profile.name}
      description={department.name}
      footer={
        <>
          <Button
            variant={profile.active ? 'danger' : 'secondary'}
            onClick={toggleActive}
            loading={update.isPending}
          >
            {profile.active ? 'Desactivar' : 'Activar'}
          </Button>
          <Button onClick={onEdit}>Editar</Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap gap-2">
          <Badge tone={profile.active ? 'success' : 'neutral'}>
            {profile.active ? 'Activo' : 'Inactivo'}
          </Badge>
          {isSensitiveProfile(profile) && (
            <Badge tone="warning">Sensível</Badge>
          )}
        </div>

        <dl className="grid grid-cols-[7rem_1fr] gap-x-4 gap-y-2.5 text-sm">
          <dt className="text-gray-500 dark:text-gray-400">Pessoas</dt>
          <dd className="text-dark dark:text-light">{people}</dd>
          <dt className="text-gray-500 dark:text-gray-400">Permissões</dt>
          <dd className="text-dark dark:text-light">
            {profile.permissions.length}
          </dd>
        </dl>

        {/*
         * A permission a profile names and the department no longer has
         * is written down but grants nothing. Saying so beats letting
         * someone read the list and believe it.
         */}
        {outside.length > 0 && (
          <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
            Sem efeito, porque o departamento já não as tem:{' '}
            {outside.map(p => ADMIN_PERMISSION_LABELS[p]).join(', ')}
          </p>
        )}

        <section className="flex flex-col gap-3 border-t border-gray-200 pt-5 dark:border-gray-600">
          <h3 className="text-sm font-semibold text-dark dark:text-light">
            Permissões
          </h3>
          <PermissionList permissions={profile.permissions} />
        </section>
      </div>
    </AppModal>
  )
}

/** Create or edit a profile: the form, in a modal. */
export function ProfileFormModal({
  department,
  profile,
  onClose
}: {
  department: DepartmentRow
  /** Absent: create a new one. */
  profile?: ProfileRow
  onClose: () => void
}) {
  const { create, update } = useProfileMutations(department.id)

  return (
    <AppModal
      isOpen
      onClose={onClose}
      size="lg"
      title={profile ? `Editar ${profile.name}` : 'Novo perfil'}
      description="Um perfil é um conjunto de permissões com nome, escolhidas dentro das do departamento. Cada administrador tem um departamento e um perfil."
    >
      <ProfileForm
        department={department}
        profile={profile}
        onCancel={onClose}
        onSave={async values => {
          try {
            if (!profile) {
              await create.mutateAsync(values)
              showToast('success', `Perfil "${values.name}" criado.`)
            } else {
              await update.mutateAsync({ profileId: profile.id, values })
              showToast('success', `Perfil "${values.name}" guardado.`)
            }
            onClose()
          } catch (err) {
            showToast('error', (err as Error).message)
          }
        }}
        isSaving={create.isPending || update.isPending}
      />
    </AppModal>
  )
}

function ProfileForm({
  department,
  profile,
  onCancel,
  onSave,
  isSaving
}: {
  department: DepartmentRow
  profile?: ProfileRow
  onCancel: () => void
  onSave: (values: {
    name: string
    permissions: AdminPermission[]
  }) => Promise<void>
  isSaving: boolean
}) {
  const [name, setName] = useState(profile?.name ?? '')
  const [permissions, setPermissions] = useState<AdminPermission[]>(
    profile?.permissions ?? []
  )

  const toggle = (permission: AdminPermission) =>
    setPermissions(current =>
      current.includes(permission)
        ? current.filter(p => p !== permission)
        : [...current, permission]
    )

  return (
    <form
      className="flex w-full flex-col gap-5"
      onSubmit={event => {
        event.preventDefault()
        if (name.trim().length < 2) {
          showToast('error', 'O nome do perfil tem de ter pelo menos 2 letras.')
          return
        }
        void onSave({ name: name.trim(), permissions })
      }}
    >
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">Nome do perfil</span>
        <input
          value={name}
          onChange={event => setName(event.target.value)}
          placeholder="Ex.: Gestor, Técnico, Atendimento"
          className="rounded-lg border border-gray-300 bg-light px-3 py-2 text-sm text-dark outline-none focus:border-primary-200 dark:border-gray-600 dark:bg-baseBgDark dark:text-light"
        />
      </label>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium">
          Permissões, dentro das do departamento
        </legend>
        {department.permissions.length === 0 ? (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Este departamento não tem permissões nenhumas, por isso um perfil
            dele também não pode ter. Acrescente-as ao departamento primeiro.
          </p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {department.permissions.map(permission => (
              <label
                key={permission}
                className="flex items-start gap-2 text-sm"
              >
                <input
                  type="checkbox"
                  checked={permissions.includes(permission)}
                  onChange={() => toggle(permission)}
                  className="mt-0.5 h-4 w-4 accent-primary-200"
                />
                <span>{ADMIN_PERMISSION_LABELS[permission]}</span>
              </label>
            ))}
          </div>
        )}
      </fieldset>

      {isSensitiveProfile({ permissions }) && (
        <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
          Este perfil tem permissões sensíveis. Quem tem "Gerir equipa" não o
          pode atribuir — só a Direcção e quem gere contas.
        </p>
      )}

      <div className="flex justify-end gap-3">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSaving}>
          Guardar
        </Button>
      </div>
    </form>
  )
}
