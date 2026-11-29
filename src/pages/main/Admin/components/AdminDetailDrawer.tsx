import { useMemo, type ReactNode } from 'react'
import {
  ADMIN_PERMISSION_GROUPS,
  ADMIN_PERMISSION_LABELS
} from '@rafaelpilartes/kandengue-shared/constants'
import type { AdminPermission } from '@rafaelpilartes/kandengue-shared/types'
import { Pencil } from 'lucide-react'
import { AppModal } from '@/components/modal/AppModal'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/ui/status-badge'
import type { AdminInterface } from '@/interfaces/IAdmin'
import type { AdminRow } from '@/modules/Api/rest/adminAccess.dao'
import { getAdminRoleLabel, getGenderLabel } from '@/utils/gettersLabels'
import { formatRegisteredAt } from '@/utils/registeredAt'
import { useDepartmentProfiles } from '@/viewModels/AccessViewModel'

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
        {label}
      </dt>
      <dd className="min-w-0 break-words text-sm text-dark dark:text-light">
        {children}
      </dd>
    </div>
  )
}

/** Read-only detail of an administrator. Editing goes through `onEdit`. */
export function AdminDetailDrawer({
  admin,
  access,
  departmentName,
  profileName,
  onClose,
  onEdit
}: {
  admin: AdminInterface
  access?: AdminRow
  departmentName?: string
  profileName?: string
  onClose: () => void
  onEdit: (admin: AdminInterface) => void
}) {
  const isDirection = access?.is_direction === true
  const { profiles, isLoading, isError } = useDepartmentProfiles(access?.department_id)
  const profile = profiles.find(p => p.id === access?.profile_id)

  // The permissions the profile hands out, in the catalogue's groups.
  const groups = useMemo(() => {
    const given = new Set<AdminPermission>(profile?.permissions ?? [])
    return ADMIN_PERMISSION_GROUPS.map(g => ({
      label: g.label,
      permissions: g.permissions.filter(p => given.has(p))
    })).filter(g => g.permissions.length > 0)
  }, [profile])

  return (
    <AppModal
      isOpen
      onClose={onClose}
      variant="drawer"
      size="md"
      title={admin.name}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Fechar
          </Button>
          <Button
            icon={<Pencil size={16} aria-hidden="true" />}
            onClick={() => onEdit(admin)}
          >
            Editar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-4">
          <Avatar src={admin.photo} alt={admin.name} size="lg" />
          <div className="flex min-w-0 flex-col gap-1">
            <span className="break-words text-base font-semibold text-dark dark:text-light">
              {admin.name}
            </span>
            <span className="break-all text-sm text-gray-500 dark:text-gray-400">
              {admin.email}
            </span>
          </div>
        </div>

        <dl className="grid gap-4 sm:grid-cols-2">
          <Field label="Estado da conta">
            <StatusBadge domain="account" value={admin.status} />
          </Field>
          <Field label="Registado em">{formatRegisteredAt(admin.created_at)}</Field>
          <Field label="Telefone">{admin.phone || '—'}</Field>
          <Field label="Tratamento na saudação">
            {admin.gender ? getGenderLabel(admin.gender) : 'Neutro'}
          </Field>
          <Field label="Departamento">
            {departmentName ?? getAdminRoleLabel(admin.role)}
          </Field>
          <Field label="Perfil">
            {isDirection ? (
              <Badge tone="brand">Direcção</Badge>
            ) : profileName ? (
              <Badge tone="neutral">{profileName}</Badge>
            ) : (
              <Badge tone="warning">Sem perfil</Badge>
            )}
          </Field>
        </dl>

        <section className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold text-dark dark:text-light">
            Permissões
          </h3>
          {isDirection ? (
            <p className="text-sm text-gray-600 dark:text-gray-300">
              A marca de Direcção dá todas as permissões, sem depender do
              departamento nem do perfil.
            </p>
          ) : isLoading ? (
            <p role="status" className="text-sm text-gray-500 dark:text-gray-400">
              A carregar as permissões…
            </p>
          ) : isError ? (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              Não foi possível ler as permissões deste perfil.
            </p>
          ) : groups.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {profileName
                ? 'Este perfil ainda não dá nenhuma permissão.'
                : 'Sem perfil atribuído, esta conta não tem permissões.'}
            </p>
          ) : (
            groups.map(group => (
              <div key={group.label} className="flex flex-col gap-1.5">
                <p className="text-xs font-semibold text-gray-600 dark:text-gray-300">
                  {group.label}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {group.permissions.map(p => (
                    <Badge key={p} tone="neutral">
                      {ADMIN_PERMISSION_LABELS[p]}
                    </Badge>
                  ))}
                </div>
              </div>
            ))
          )}
        </section>
      </div>
    </AppModal>
  )
}
