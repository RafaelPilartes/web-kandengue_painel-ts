import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus } from 'lucide-react'

// Components
import TableRow from '@/components/table/TableRowUser'
import { ExportListButton } from '@/components/ExportListButton'
import { ListFooter } from '@/components/ListFooter'
import { ListPage } from '@/components/list/ListPage'
import { DataTable, type DataTableColumn } from '@/components/list/DataTable'
import { Button } from '@/components/ui/button'
import { SearchField } from '@/components/ui/search-field'
import { SelectSearchableCustom } from '@/components/selects/SelectSearchableCustom'
import { useConfirm } from '@/hooks/useConfirm'
import { showToast } from '@/utils/toasts'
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
  useUserSearch,
  fetchUsersPage
} from '@/viewModels/UserViewModel'
import { useSearchTerm } from '@/hooks/useSearchTerm'
import { toUserExportRows } from '@/utils/exportRows'
import type { UserEntity } from '@/core/entities/User'
import { mapFirebaseError } from '@/helpers/mapFirebaseError'

export function UserPage() {
  const navigate = useNavigate()

  // Filtros
  const search = useSearchTerm()

  const [filters, setFilters] = useState<Partial<UserEntity>>()

  const { softDeleteUser } = useUsersActions()
  const list = useUsersList({ filters, searchTerm: search.debounced })
  const { data: count, isError: countError, refetch: refetchCount } =
    useUserCount(filters)
  const found = useUserSearch(search.active ? search.debounced : '', filters)

  const users = search.active ? (found.data ?? []) : list.items
  const isLoadingUsers = search.active ? found.isLoading : list.isLoading
  const isErrorUsers = search.active ? found.isError : !!list.error && list.items.length === 0
  const retryUsers = search.active ? found.refetch : list.refetch
  const confirm = useConfirm()

  // Estados para modais
  const [rowSelect, setRowSelect] = useState<UserInterface | null>(null)
  const [modalCreateRowIsOpen, setModalCreateRowIsOpen] = useState(false)
  const [modalEditRowIsOpen, setModalEditRowIsOpen] = useState(false)

  const breadcrumbs = [
    { label: 'Utilizadores' },
    { label: 'Passageiros' }
  ]

  const columns: DataTableColumn[] = [
    { key: 'passenger', header: 'Passageiro', width: 'min-w-[16rem]' },
    { key: 'contact', header: 'Contacto', width: 'min-w-[8rem]' },
    { key: 'status', header: 'Estado da conta', width: 'min-w-[8rem]' },
    { key: 'registeredAt', header: 'Registado em', width: 'min-w-[8rem]' },
    { key: 'actions', header: 'Acções', srOnly: true, width: 'w-[4rem]' }
  ]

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

  // Abrir modal de criação
  function openModalCreateRow() {
    setModalCreateRowIsOpen(true)
  }

  // Abrir modal de edição
  function openModalEditRow(item: UserInterface) {
    setRowSelect(item)
    setModalEditRowIsOpen(true)
  }

  // Abrir página de detalhe
  const openPageViewRow = (id: string) => {
    navigate(`${routsNameMain.users.passengers.viewStr}${id}`)
  }

  // Exclusão com confirmação
  async function handleDeleteRow(item: UserInterface) {
    const confirmed = await confirm({
      title: `Eliminar o passageiro ${item.name}?`,
      description:
        'O passageiro deixa de aparecer na lista e já não consegue entrar na aplicação. Esta acção não se pode desfazer.',
      confirmLabel: 'Eliminar passageiro',
      tone: 'danger'
    })
    if (!confirmed) return

    try {
      await softDeleteUser.mutateAsync({
        id: item.id as string,
        firebaseUid: item.firebase_uid
      })
      showToast('success', `Passageiro ${item.name} eliminado.`)
    } catch (error) {
      const message = mapFirebaseError(error)
      showToast(
        'error',
        `Não foi possível eliminar o passageiro. ${String(message)}`
      )
    }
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

  const isFiltered = search.active || filters?.status !== undefined

  return (
    <>
      <ListPage
        header={{
          title: 'Passageiros',
          description:
            'Consulte, crie e edite as contas dos passageiros.',
          breadcrumbs
        }}
        filters={
          <div className="w-full min-w-[12rem] max-w-[16rem]">
            <SelectSearchableCustom
              name="status"
              label="Estado da conta"
              options={userStatusOptions}
              onOptionChange={e => handleUserStatusChange(e as string)}
            />
          </div>
        }
        search={
          <SearchField
            label="Pesquisar passageiros"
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
            fetchPage={(after, limit) => fetchUsersPage({ filters, limit, after })}
            toRows={toUserExportRows}
            filename="passengers"
            title="Passageiros"
            searchRows={search.active ? users : null}
          />
        }
        primaryAction={
          <Button icon={<Plus size={16} aria-hidden="true" />} onClick={openModalCreateRow}>
            Criar passageiro
          </Button>
        }
        footer={
          <ListFooter
            count={count}
            searching={search.active}
            searchResults={users.length}
            hasMore={!!list.hasNextPage}
            loadingMore={list.isFetchingNextPage}
            loadError={!search.active && !!list.error && list.items.length > 0}
            onLoadMore={() => list.fetchNextPage()}
          />
        }
      >
        <DataTable
          columns={columns}
          caption="Lista de passageiros"
          state={{
            isLoading: isLoadingUsers,
            isError: isErrorUsers,
            onRetry: () => void retryUsers(),
            isEmpty: users.length === 0
          }}
          empty={
            isFiltered
              ? {
                  title: 'Nenhum passageiro corresponde à pesquisa',
                  description: 'Experimente outro termo ou retire os filtros.',
                  filtered: true
                }
              : {
                  title: 'Ainda não há passageiros',
                  description: 'Os passageiros criados aparecem aqui.',
                  action: (
                    <Button icon={<Plus size={16} aria-hidden="true" />} onClick={openModalCreateRow}>
                      Criar passageiro
                    </Button>
                  )
                }
          }
        >
          {rowsTable}
        </DataTable>
      </ListPage>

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
    </>
  )
}
