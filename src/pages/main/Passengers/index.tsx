import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import swal from 'sweetalert'
import { IoSearchSharp } from 'react-icons/io5'
import { Spinner } from 'phosphor-react'

// Components
import TableRow from '@/components/table/TableRowUser'
import { Breadcrumbs } from '@/components/Breadcrumbs'
import ExportToExcel from '@/components/ExportToExcel'
import { ListFooter } from '@/components/ListFooter'
import { InputWithButton } from '@/components/input/InputWithButton'
import { SelectSearchableCustom } from '@/components/selects/SelectSearchableCustom'
import { ModalCreateUser } from './components/ModalCreate'
import { ModalEditUser } from './components/ModalEdit'

// Data
import { routsNameMain } from '@/constants/routsName'
import { userStatusOptions } from '@/data/selectOption'

// Interfaces
import type { UserInterface } from '@/interfaces/IUser'

// ViewModel
import {
  useUsersActions,
  useUsersList,
  useUserCount,
  useUserSearch
} from '@/viewModels/UserViewModel'
import { useSearchTerm } from '@/hooks/useSearchTerm'
import { toUserExportRows } from '@/utils/exportRows'
import type { UserEntity } from '@/core/entities/User'

export function UserPage() {
  const navigate = useNavigate()

  // Filtros
  const search = useSearchTerm()

  const [filters, setFilters] = useState<Partial<UserEntity>>()

  const { softDeleteUser } = useUsersActions()
  const list = useUsersList({ filters, searchTerm: search.debounced })
  const { data: count } = useUserCount(filters)
  const found = useUserSearch(search.active ? search.debounced : '', filters)

  const users = search.active ? (found.data ?? []) : list.items
  const isLoadingUsers = search.active ? found.isLoading : list.isLoading
  const dataToExport = useMemo(() => toUserExportRows(users), [users])

  // Estados para modais
  const [rowSelect, setRowSelect] = useState<UserInterface | null>(null)
  const [modalCreateRowIsOpen, setModalCreateRowIsOpen] = useState(false)
  const [modalEditRowIsOpen, setModalEditRowIsOpen] = useState(false)

  // Consts
  const namePageUppercase = 'Usuários'
  const namePageLowercase = 'usuários'
  const namePageSingular = 'usuário'

  const itemsBreadcrumbs = [
    { label: 'Início', to: routsNameMain.home },
    { label: namePageUppercase, to: routsNameMain.users.passengers.index },
    { label: 'Listagem' }
  ]

  // Navegação
  const handleNavigation = (page: string) => {
    navigate(page)
  }

  // Handle Select
  const handleUserStatusChange = (valueSelected: string) => {
    if (valueSelected === '') {
      setFilters(prev => ({ ...prev, status: undefined })) // limpa filtro
    } else {
      setFilters(prev => ({
        ...prev,
        status: valueSelected as UserEntity['status']
      }))
    }
  }


  // Abrir modal de edição
  function openModalEditRow(item: UserInterface) {
    setRowSelect(item)
    setModalEditRowIsOpen(true)
  }

  // Abrir página de detalhe
  const openPageViewRow = (id: string) => {
    handleNavigation(`${routsNameMain.users.passengers.viewStr}${id}`)
  }

  // Exclusão com confirmação
  function handleDeleteRow(item: UserInterface) {
    swal({
      title: 'Tem certeza?',
      text: 'Uma vez excluído, você não poderá recuperar!',
      buttons: ['Cancelar', 'Confirmar'],
      icon: 'warning',
      dangerMode: true
    }).then(async willDelete => {
      if (willDelete) {
        softDeleteUser.mutate({
          id: item.id as string,
          firebaseUid: item.firebase_uid
        })
      } else {
        swal('O registro está seguro!', { icon: 'error' })
      }
    })
  }

  // Tabela
  const rowsTable = useMemo(
    () =>
      users?.map(item => (
        <TableRow
          key={item.id}
          rowItem={item}
          openModalEditRow={openModalEditRow}
          handleDeleteRow={handleDeleteRow}
          openPageViewRow={openPageViewRow}
        />
      )),
    [users]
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
        {/* Filtro por status */}
        <SelectSearchableCustom
          name="status"
          label="Status"
          options={userStatusOptions}
          onOptionChange={e => handleUserStatusChange(e as string)}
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
            filename="users"
            sheetName="Useristradores"
            titlePage="Lista de Useristradores"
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
                <th className="px-3 py-3 min-w-[18rem]">Usuário</th>
                <th className="px-3 py-3 min-w-[8rem]">Telefone</th>
                <th className="px-3 py-3 min-w-[8rem]">Status</th>
                <th className="px-3 py-3 min-w-[12rem]">Data de Cadastro</th>
                <th className="px-3 py-3 min-w-[8rem]">Ação</th>
              </tr>
            </thead>

            <tbody>
              {isLoadingUsers ? (
                <tr>
                  <td colSpan={7} className="text-center py-6">
                    <Spinner
                      size={28}
                      className="text-primary-200 animate-spin"
                    />
                  </td>
                </tr>
              ) : users?.length ? (
                rowsTable
              ) : (
                <tr>
                  <td colSpan={7} className="text-center py-6">
                    Nenhum registro encontrado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          <ListFooter
            count={count}
            searching={search.active}
            searchResults={users.length}
            hasMore={!!list.hasNextPage}
            loadingMore={list.isFetchingNextPage}
            onLoadMore={() => list.fetchNextPage()}
          />
        </div>
      </div>

      {modalCreateRowIsOpen && (
        <ModalCreateUser
          modalCreateRowIsOpen={modalCreateRowIsOpen}
          setModalCreateRowIsOpen={setModalCreateRowIsOpen}
        />
      )}
      {modalEditRowIsOpen && rowSelect && (
        <ModalEditUser
          modalEditRowIsOpen={modalEditRowIsOpen}
          setModalEditRowIsOpen={setModalEditRowIsOpen}
          baseInfo={rowSelect}
        />
      )}
    </div>
  )
}
