import { useState, useMemo } from 'react'
import { Plus } from 'lucide-react'

// Components
import TableRow from '@/components/table/TableRowAdmin'
import { ExportListButton } from '@/components/ExportListButton'
import { ListFooter } from '@/components/ListFooter'
import { ListPage } from '@/components/list/ListPage'
import { DataTable, type DataTableColumn } from '@/components/list/DataTable'
import { Button } from '@/components/ui/button'
import { SearchField } from '@/components/ui/search-field'
import { SelectSearchableCustom } from '@/components/selects/SelectSearchableCustom'
import { ModalCreateAdmin } from './components/ModalCreate'
import { ModalEditAdmin } from './components/ModalEdit'
import { AdminDetailDrawer } from './components/AdminDetailDrawer'

// Interfaces
import type { AdminInterface } from '@/interfaces/IAdmin'

// ViewModel
import {
  useAdminsList,
  useAdminCount,
  useAdminSearch,
  fetchAdminsPage
} from '@/viewModels/AdminViewModel'
import { useSearchTerm } from '@/hooks/useSearchTerm'
import { toAdminExportRows } from '@/utils/exportRows'
import type { AdminEntity } from '@/core/entities/Admin'
import {
  useAdminDirectory,
  useDepartments
} from '@/viewModels/AccessViewModel'

export function AdminPage() {
  // Filtros
  const search = useSearchTerm()
  // filters?: Partial<AdminEntity>
  const [filters, setFilters] = useState<Partial<AdminEntity>>()

  const list = useAdminsList({ filters, searchTerm: search.debounced })
  const { data: count, isError: countError, refetch: refetchCount } =
    useAdminCount(filters)
  const found = useAdminSearch(search.active ? search.debounced : '', filters)

  const admins = search.active ? (found.data ?? []) : list.items
  const isLoadingAdmins = search.active ? found.isLoading : list.isLoading
  const isErrorAdmins = search.active ? found.isError : !!list.error && list.items.length === 0
  const retryAdmins = search.active ? found.refetch : list.refetch

  // Department and level live outside the lib 3.1 entity; read them from the API.
  const { byId: accessById } = useAdminDirectory()
  const { departments, byId: departmentsById } = useDepartments()
  // The role of a migrated admin is its department id, so the old role filter
  // filters by department.
  const departmentOptions = departments.map(d => ({
    value: d.id,
    label: d.name
  }))

  // Estados para modais
  const [rowSelect, setRowSelect] = useState<AdminInterface | null>(null)
  const [modalCreateRowIsOpen, setModalCreateRowIsOpen] = useState(false)
  const [modalEditRowIsOpen, setModalEditRowIsOpen] = useState(false)
  const [detailOpen, setDetailOpen] = useState(false)

  const breadcrumbs = [
    { label: 'Utilizadores' },
    { label: 'Administradores' }
  ]

  const columns: DataTableColumn[] = [
    { key: 'admin', header: 'Administrador', width: 'min-w-[16rem]', mobile: 'title' },
    { key: 'department', header: 'Departamento · Perfil', width: 'min-w-[11rem]' },
    { key: 'status', header: 'Estado da conta', width: 'min-w-[8rem]' },
    { key: 'contact', header: 'Contacto', width: 'min-w-[8rem]' },
    { key: 'registeredAt', header: 'Registado em', width: 'min-w-[8rem]', mobile: 'hide' }
  ]

  // Handle Select
  const handleAdminRoleChange = (valueSelected: string) => {
    if (valueSelected === '') {
      setFilters(prev => ({ ...prev, role: undefined })) // limpa filtro
    } else {
      setFilters(prev => ({
        ...prev,
        role: valueSelected as AdminEntity['role']
      }))
    }
  }

  // Open the read-only detail
  function openDetail(item: AdminInterface) {
    setRowSelect(item)
    setDetailOpen(true)
  }

  // Edit starts from the detail: close the drawer, open the modal
  function openModalEditRow(item: AdminInterface) {
    setRowSelect(item)
    setDetailOpen(false)
    setModalEditRowIsOpen(true)
  }

  // Abrir modal de criação
  function openModalCreateRow() {
    setModalCreateRowIsOpen(true)
  }

  // Tabela
  const rowsTable = useMemo(
    () =>
      admins?.map(item => (
        <TableRow
          key={item.id}
          rowItem={item}
          access={accessById.get(item.id as string)}
          departmentName={
            departmentsById.get(
              accessById.get(item.id as string)?.department_id ?? ''
            )?.name
          }
          profileName={accessById.get(item.id as string)?.profile_name ?? undefined}
          onOpen={openDetail}
        />
      )),
    [admins, accessById, departmentsById]
  )

  const isFiltered = search.active || filters?.role !== undefined

  return (
    <>
      <ListPage
        header={{
          title: 'Administradores',
          description:
            'Consulte e crie as contas de quem gere o painel, com o departamento e o perfil de cada uma. Abra um administrador para ver tudo e para o editar.',
          breadcrumbs
        }}
        filters={
          <div className="w-full min-w-[12rem] max-w-[16rem]">
            <SelectSearchableCustom
              name="role"
              label="Departamento"
              options={departmentOptions}
              onOptionChange={e => handleAdminRoleChange(e as string)}
            />
          </div>
        }
        search={
          <SearchField
            label="Pesquisar administradores"
            // Prefix search: matches the start of the name, phone, email or the exact ID.
            placeholder="Pesquisar por nome, telefone, email ou ID"
            onChange={e => search.setTerm(e.target.value)}
          />
        }
        exportButton={
          <ExportListButton
            count={count}
            countError={countError}
            onRetryCount={() => void refetchCount()}
            fetchPage={(after, limit) => fetchAdminsPage({ filters, limit, after })}
            toRows={toAdminExportRows}
            filename="admins"
            title="Administradores"
            searchRows={search.active ? admins : null}
          />
        }
        primaryAction={
          <Button icon={<Plus size={16} aria-hidden="true" />} onClick={openModalCreateRow}>
            Criar administrador
          </Button>
        }
        footer={
          <ListFooter
            count={count}
            searching={search.active}
            searchResults={admins.length}
            hasMore={!!list.hasNextPage}
            loadingMore={list.isFetchingNextPage}
            loadError={!search.active && !!list.error && list.items.length > 0}
            onLoadMore={() => list.fetchNextPage()}
          />
        }
      >
        <DataTable
          columns={columns}
          caption="Lista de administradores"
          state={{
            isLoading: isLoadingAdmins,
            isError: isErrorAdmins,
            onRetry: () => void retryAdmins(),
            isEmpty: admins.length === 0
          }}
          empty={
            isFiltered
              ? {
                  title: 'Nenhum administrador corresponde à pesquisa',
                  description: 'Experimente outro termo ou retire os filtros.',
                  filtered: true
                }
              : {
                  title: 'Ainda não há administradores',
                  description: 'Os administradores criados aparecem aqui.',
                  action: (
                    <Button icon={<Plus size={16} aria-hidden="true" />} onClick={openModalCreateRow}>
                      Criar administrador
                    </Button>
                  )
                }
          }
        >
          {rowsTable}
        </DataTable>
      </ListPage>

      {modalCreateRowIsOpen && (
        <ModalCreateAdmin
          modalCreateRowIsOpen={modalCreateRowIsOpen}
          setModalCreateRowIsOpen={setModalCreateRowIsOpen}
        />
      )}
      {detailOpen && rowSelect && (
        <AdminDetailDrawer
          admin={rowSelect}
          access={accessById.get(rowSelect.id as string)}
          departmentName={
            departmentsById.get(
              accessById.get(rowSelect.id as string)?.department_id ?? ''
            )?.name
          }
          profileName={
            accessById.get(rowSelect.id as string)?.profile_name ?? undefined
          }
          onClose={() => setDetailOpen(false)}
          onEdit={openModalEditRow}
        />
      )}
      {modalEditRowIsOpen && rowSelect && (
        <ModalEditAdmin
          modalEditRowIsOpen={modalEditRowIsOpen}
          setModalEditRowIsOpen={setModalEditRowIsOpen}
          baseInfo={rowSelect}
        />
      )}
    </>
  )
}
