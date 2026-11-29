import { isSensitiveProfile } from '@rafaelpilartes/kandengue-shared/functions'
import { Plus, ShieldAlert } from 'lucide-react'
import { useState } from 'react'
import { AppModal } from '@/components/modal/AppModal'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { useConfirm } from '@/hooks/useConfirm'
import type {
  DepartmentRow,
  ProfileRow
} from '@/modules/Api/rest/adminAccess.dao'
import { showToast } from '@/utils/toasts'
import {
  useDepartmentProfiles,
  useDepartments
} from '@/viewModels/AccessViewModel'
import { PermissionList } from './PermissionList'
import { ProfileDetailDrawer, ProfileFormModal } from './ProfilesModal'

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`

/**
 * The detail of one department: its state, its members, the permissions it
 * holds and a one-line summary of each profile. A profile opens its own
 * detail; the department is edited in `DepartmentModal` via `onEdit`.
 */
export function DepartmentDrawer({
  department,
  onClose,
  onEdit
}: {
  department: DepartmentRow
  onClose: () => void
  onEdit: () => void
}) {
  const confirm = useConfirm()
  const { update } = useDepartments()
  const { profiles, isLoading } = useDepartmentProfiles(department.id)
  const [openProfileId, setOpenProfileId] = useState<string | null>(null)
  const [profileForm, setProfileForm] = useState<ProfileRow | 'new' | null>(
    null
  )
  const openProfile = profiles.find(p => p.id === openProfileId)

  async function toggleActive() {
    const deactivating = department.active
    const members = plural(department.member_count, 'pessoa', 'pessoas')
    const ok = await confirm({
      title: deactivating
        ? `Desactivar ${department.name}?`
        : `Activar ${department.name}?`,
      description: deactivating
        ? `${members} neste departamento ${
            department.member_count === 1 ? 'perde' : 'perdem'
          } as permissões que ele dá.`
        : `${members} neste departamento ${
            department.member_count === 1 ? 'volta' : 'voltam'
          } a ter as permissões que ele dá.`,
      confirmLabel: deactivating
        ? 'Desactivar departamento'
        : 'Activar departamento',
      tone: deactivating ? 'danger' : 'primary'
    })
    if (!ok) return
    try {
      await update.mutateAsync({
        id: department.id,
        values: { active: !department.active }
      })
      showToast(
        'success',
        deactivating
          ? `${department.name} desactivado.`
          : `${department.name} activado.`
      )
    } catch (err) {
      showToast('error', (err as Error).message)
    }
  }

  if (profileForm)
    return (
      <ProfileFormModal
        department={department}
        profile={profileForm === 'new' ? undefined : profileForm}
        onClose={() => setProfileForm(null)}
      />
    )

  if (openProfile)
    return (
      <ProfileDetailDrawer
        department={department}
        profile={openProfile}
        onClose={() => setOpenProfileId(null)}
        onEdit={() => setProfileForm(openProfile)}
      />
    )

  return (
    <AppModal
      isOpen
      onClose={onClose}
      variant="drawer"
      size="md"
      title={department.name}
      footer={
        <>
          <Button
            variant={department.active ? 'danger' : 'secondary'}
            onClick={toggleActive}
            loading={update.isPending}
          >
            {department.active ? 'Desactivar' : 'Activar'}
          </Button>
          <Button variant="secondary" onClick={onEdit}>
            Editar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap gap-2">
          <Badge tone={department.active ? 'success' : 'neutral'}>
            {department.active ? 'Activo' : 'Inactivo'}
          </Badge>
        </div>

        <dl className="grid grid-cols-[7rem_1fr] gap-x-4 gap-y-2.5 text-sm">
          <dt className="text-gray-500 dark:text-gray-400">Membros</dt>
          <dd className="text-dark dark:text-light">
            {plural(department.member_count, 'pessoa', 'pessoas')}
          </dd>
          <dt className="text-gray-500 dark:text-gray-400">Permissões</dt>
          <dd className="text-dark dark:text-light">
            {department.permissions.length}
          </dd>
        </dl>

        <section className="flex flex-col gap-3 border-t border-gray-200 pt-5 dark:border-gray-600">
          <h3 className="text-sm font-semibold text-dark dark:text-light">
            Permissões do departamento
          </h3>
          <PermissionList permissions={department.permissions} />
        </section>

        <section className="flex flex-col gap-3 border-t border-gray-200 pt-5 dark:border-gray-600">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-dark dark:text-light">
              Perfis
            </h3>
            <Button
              size="sm"
              variant="secondary"
              icon={<Plus size={14} aria-hidden="true" />}
              onClick={() => setProfileForm('new')}
            >
              Novo perfil
            </Button>
          </div>
          {isLoading ? (
            <p className="text-sm text-gray-500">A carregar perfis…</p>
          ) : profiles.length === 0 ? (
            <EmptyState
              compact
              icon={<ShieldAlert size={28} />}
              title="Este departamento ainda não tem perfis"
              description="Sem um perfil, ninguém neste departamento tem permissões."
            />
          ) : (
            <ul className="flex flex-col divide-y divide-gray-200 rounded-lg border border-gray-200 dark:divide-gray-700 dark:border-gray-700">
              {profiles.map(profile => (
                <li key={profile.id}>
                  <button
                    type="button"
                    onClick={() => setOpenProfileId(profile.id)}
                    aria-label={`Abrir o perfil ${profile.name}`}
                    className="flex w-full flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-left transition-colors hover:bg-gray-100/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-200 dark:hover:bg-gray-700/40"
                  >
                    <span className="flex min-w-0 flex-col">
                      <span className="text-sm font-medium text-dark dark:text-light">
                        {profile.name}
                      </span>
                      <span className="text-xs text-gray-500 dark:text-gray-400">
                        {plural(profile.member_count, 'pessoa', 'pessoas')} ·{' '}
                        {plural(
                          profile.permissions.length,
                          'permissão',
                          'permissões'
                        )}
                      </span>
                    </span>
                    <span className="flex gap-1.5">
                      {!profile.active && (
                        <Badge tone="neutral">Inactivo</Badge>
                      )}
                      {isSensitiveProfile(profile) && (
                        <Badge tone="warning">Sensível</Badge>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AppModal>
  )
}
