import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import swal from 'sweetalert'
import { IoSearchSharp } from 'react-icons/io5'
import { Spinner } from 'phosphor-react'

// Components
import TableRow from '@/components/table/TableRowAdmin'
import { Breadcrumbs } from '@/components/Breadcrumbs'
import ExportToExcel from '@/components/ExportToExcel'
import { ListFooter } from '@/components/ListFooter'
import { InputWithButton } from '@/components/input/InputWithButton'
import { SelectSearchableCustom } from '@/components/selects/SelectSearchableCustom'
import { ModalCreateAdmin } from './components/ModalCreate'
import { ModalEditAdmin } from './components/ModalEdit'

// Data
import { routsNameMain } from '@/constants/routsName'

// Interfaces
import type { AdminInterface } from '@/interfaces/IAdmin'

// ViewModel
import {
  useAdminsActions,
  useAdminsList,
  useAdminCount,
  useAdminSearch
} from '@/viewModels/AdminViewModel'
import { useSearchTerm } from '@/hooks/useSearchTerm'
import { toAdminExportRows } from '@/utils/exportRows'
import type { AdminEntity } from '@/core/entities/Admin'
import {
  useAdminDirectory,
  useDepartments
} from '@/viewModels/AccessViewModel'

export function AdminPage() {
  const navigate = useNavigate()

  // Filtros
  const search = useSearchTerm()
  // filters?: Partial<AdminEntity>
  const [filters, setFilters] = useState<Partial<AdminEntity>>()

  const { deleteAdmin } = useAdminsActions()
  const list = useAdminsList({ filters, searchTerm: search.debounced })
  const { data: count } = useAdminCount(filters)
  const found = useAdminSearch(search.active ? search.debounced : '', filters)

  const admins = search.active ? (found.data ?? []) : list.items
  const isLoadingAdmins = search.active ? found.isLoading : list.isLoading
  const dataToExport = useMemo(() => toAdminExportRows(admins), [admins])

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

  // Consts
  const namePageUppercase = 'Administradores'
  const namePageLowercase = 'administradores'
  const namePageSingular = 'administrador'

  const itemsBreadcrumbs = [
    { label: 'Início', to: routsNameMain.home },
    { label: namePageUppercase, to: routsNameMain.users.admins.index },
    { label: 'Listagem' }
  ]

  // Navegação
  const handleNavigation = (page: string) => {
    navigate(page)
  }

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

  // Abrir modal de edição
  function openModalEditRow(item: AdminInterface) {
    setRowSelect(item)
    setModalEditRowIsOpen(true)
  }

  // Abrir página de detalhe
  const openPageViewRow = (id: string) => {
    handleNavigation(`${routsNameMain.users.admins.viewStr}${id}`)
  }

  // Exclusão com confirmação
  function handleDeleteRow(id: string) {
    swal({
      title: 'Tem certeza?',
      text: 'Uma vez excluído, você não poderá recuperar!',
      buttons: ['Cancelar', 'Confirmar'],
      icon: 'warning',
      dangerMode: true
    }).then(async willDelete => {
      if (willDelete) {
        deleteAdmin.mutate(id)
      } else {
        swal('O registro está seguro!', { icon: 'error' })
      }
    })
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
          openModalEditRow={openModalEditRow}
          handleDeleteRow={handleDeleteRow}
          openPageViewRow={openPageViewRow}
        />
      )),
    [admins, accessById, departmentsById]
  )

  return (
    <div className="w-full h-full flex flex-col gap-6">
      {/* Header */}
      <div className="w-full p-6 rounded-md bg-light dark:bg-dark flex flex-col gap-6">
        <div className="w-full flex flex-row justify-between items-center max-w-s-960:flex-col max-w-s-960:items-start gap-2">
          <h1 className="text-2xl font-bold text-dark dark:text-light">
            {namePageUppercase}
          </h1>
          <Breadcrumbs items={itemsBreadcrumbs} />
        </div>
      </div>

      {/* Ações */}
      <div className="w-full grid gap-6 md:grid-cols-5">
        {/* Filtro por role */}
        <SelectSearchableCustom
          name="role"
          label="Departamento"
          options={departmentOptions}
          onOptionChange={e => handleAdminRoleChange(e as string)}
        />
      </div>
      <div className="w-full flex flex-row justify-between items-end max-w-s-960:flex-col max-w-s-960:items-start gap-2">
        <div className="flex flex-row gap-4 items-center max-w-s-640:flex-col max-w-s-640:items-start">
          <button
            onClick={() => setModalCreateRowIsOpen(true)}
            className="py-2 px-4 rounded-lg bg-primary-200 text-white hover:bg-primary-500 active:bg-primary-700 flex items-center gap-4 transition-all"
          >
            Cadastrar {namePageSingular}
          </button>

          <ExportToExcel
            data={dataToExport}
            filename="admins"
            sheetName="Administradores"
            titlePage="Lista de Administradores"
            imageSrc="/logo/logo.png"
            orientation="landscape"
            scale={0.8}
          />
        </div>

        <div className="w-full max-w-sm">
          <InputWithButton
            onChange={e => search.setTerm(e.target.value)}
            // Prefix search: matches the start of the name, phone, email or the exact ID.
            placeholder="Pesquisar por nome, telefone, email ou ID"
            icon={<IoSearchSharp size={20} />}
            onButtonClick={() => undefined} // the search runs as you type
          />
        </div>
      </div>

      {/* Tabela */}
      <div className="w-full p-6 rounded-md bg-light dark:bg-dark flex flex-col gap-6">
        <h1 className="text-xl font-bold text-dark dark:text-light">
          Listagem de {namePageLowercase}
        </h1>

        <div className="relative w-full overflow-x-auto">
          <table className="w-full text-sm text-left text-gray-500 dark:text-gray-400">
            <thead className="text-sm font-thin bg-gray-300/40 dark:bg-gray-500/40">
              <tr className="border-b dark:border-gray-700">
                <th className="px-3 py-3 w-[0rem]">Id</th>
                <th className="px-3 py-3 min-w-[18rem]">Utilizador</th>
                <th className="px-3 py-3 min-w-[8rem]">Telefone</th>
                <th className="px-3 py-3 min-w-[12rem]">Departamento</th>
                <th className="px-3 py-3 min-w-[7rem]">Perfil</th>
                <th className="px-3 py-3 min-w-[7rem]">Estado</th>
                <th className="px-3 py-3 min-w-[12rem]">Data de Cadastro</th>
                <th className="px-3 py-3 min-w-[8rem]">Ação</th>
              </tr>
            </thead>

            <tbody>
              {isLoadingAdmins ? (
                <tr>
                  <td colSpan={8} className="text-center py-6">
                    <Spinner
                      size={28}
                      className="text-primary-200 animate-spin"
                    />
                  </td>
                </tr>
              ) : admins?.length ? (
                rowsTable
              ) : (
                <tr>
                  <td colSpan={8} className="text-center py-6">
                    Nenhum registro encontrado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          <ListFooter
            count={count}
            searching={search.active}
            searchResults={admins.length}
            hasMore={!!list.hasNextPage}
            loadingMore={list.isFetchingNextPage}
            onLoadMore={() => list.fetchNextPage()}
          />
        </div>
      </div>

      {modalCreateRowIsOpen && (
        <ModalCreateAdmin
          modalCreateRowIsOpen={modalCreateRowIsOpen}
          setModalCreateRowIsOpen={setModalCreateRowIsOpen}
        />
      )}
      {modalEditRowIsOpen && rowSelect && (
        <ModalEditAdmin
          modalEditRowIsOpen={modalEditRowIsOpen}
          setModalEditRowIsOpen={setModalEditRowIsOpen}
          baseInfo={rowSelect}
        />
      )}
    </div>
  )
}
