import { Plus } from 'lucide-react'
import { useState } from 'react'
import { DataRow, DataTable, type DataTableColumn } from '@/components/list/DataTable'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/page-header'
import { Panel } from '@/components/ui/panel'
import { routsNameMain } from '@/constants/routsName'
import type { DepartmentRow } from '@/modules/Api/rest/adminAccess.dao'
import { useDepartments } from '@/viewModels/AccessViewModel'
import { DepartmentDrawer } from './DepartmentDrawer'
import { DepartmentModal } from './DepartmentModal'

const COLUMNS: DataTableColumn[] = [
  { key: 'name', header: 'Departamento', width: 'min-w-[14rem]', mobile: 'title' },
  { key: 'members', header: 'Membros', width: 'min-w-[6rem]' },
  { key: 'permissions', header: 'Permissões', width: 'min-w-[6rem]' },
  { key: 'status', header: 'Estado', width: 'min-w-[6rem]' }
]

export function DepartmentsPage() {
  const { departments, isLoading } = useDepartments()
  const [editing, setEditing] = useState<DepartmentRow | 'new' | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  // Read from the list so the drawer follows a save or a state change.
  const opened = departments.find(d => d.id === openId)

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader
        title="Departamentos"
        description="O departamento guarda as permissões que existem nele. Cada administrador tem um departamento e um perfil, e é o perfil que lhe dá as permissões."
        breadcrumbs={[
          { label: 'Início', to: routsNameMain.home },
          { label: 'Departamentos' }
        ]}
        actions={
          <Button icon={<Plus size={16} />} onClick={() => setEditing('new')}>
            Novo departamento
          </Button>
        }
      />

      <Panel>
        <DataTable
          columns={COLUMNS}
          caption="Lista de departamentos"
          state={{
            isLoading,
            isError: false,
            isEmpty: departments.length === 0
          }}
          empty={{
            title: 'Ainda não há departamentos',
            description:
              'Crie o primeiro e depois atribua-lhe administradores no ecrã de Administradores.',
            action: (
              <Button onClick={() => setEditing('new')}>
                Criar departamento
              </Button>
            )
          }}
        >
          {departments.map(d => (
            <DataRow
              key={d.id}
              onOpen={() => setOpenId(d.id)}
              label={`Abrir ${d.name}`}
            >
              <td className="px-3 py-3 font-medium text-dark dark:text-light">
                {d.name}
              </td>
              <td className="px-3 py-3">
                {d.member_count} {d.member_count === 1 ? 'pessoa' : 'pessoas'}
              </td>
              <td className="px-3 py-3">
                {d.permissions.length}{' '}
                {d.permissions.length === 1 ? 'permissão' : 'permissões'}
              </td>
              <td className="px-3 py-3">
                <Badge tone={d.active ? 'success' : 'neutral'}>
                  {d.active ? 'Activo' : 'Inactivo'}
                </Badge>
              </td>
            </DataRow>
          ))}
        </DataTable>
      </Panel>

      {opened && editing === null && (
        <DepartmentDrawer
          department={opened}
          onClose={() => setOpenId(null)}
          onEdit={() => setEditing(opened)}
        />
      )}

      {editing && (
        <DepartmentModal
          department={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}
