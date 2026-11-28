import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'

// Components
import TableRow from '@/components/table/TableRowApplication'
import { ExportListButton } from '@/components/ExportListButton'
import { ListFooter } from '@/components/ListFooter'
import { ListPage } from '@/components/list/ListPage'
import { DataTable, type DataTableColumn } from '@/components/list/DataTable'
import { SearchField } from '@/components/ui/search-field'
import { useConfirm } from '@/hooks/useConfirm'
import { showToast } from '@/utils/toasts'
import { mapFirebaseError } from '@/helpers/mapFirebaseError'
import type { ApplicationInterface } from '@/interfaces/IApplication'
import { SelectSearchableCustom } from '@/components/selects/SelectSearchableCustom'

// Data
import { routsNameMain } from '@/constants/routsName'
import {
  applicationStatusOptions
} from '@/data/selectOption'

// ViewModel
import {
  useApplicationsActions,
  useApplicationsList,
  useApplicationCount,
  useApplicationSearch,
  fetchApplicationsPage
} from '@/viewModels/ApplicationViewModel'
import { useSearchTerm } from '@/hooks/useSearchTerm'
import { toApplicationExportRows } from '@/utils/exportRows'
import type { ApplicationEntity } from '@/core/entities/Application'

export function ApplicationPage() {
  const navigate = useNavigate()

  // Filtros
  const search = useSearchTerm()

  const [filters, setFilters] = useState<Partial<ApplicationEntity>>()

  const { deleteApplication } = useApplicationsActions()
  const list = useApplicationsList({ filters, searchTerm: search.debounced })
  const { data: count, isError: countError, refetch: refetchCount } =
    useApplicationCount(filters)
  const found = useApplicationSearch(search.active ? search.debounced : '', filters)

  const applications = search.active ? (found.data ?? []) : list.items
  const isLoadingApplications = search.active ? found.isLoading : list.isLoading
  const isErrorApplications = search.active ? found.isError : !!list.error && list.items.length === 0
  const retryApplications = search.active ? found.refetch : list.refetch
  const confirm = useConfirm()

  const breadcrumbs = [
    { label: 'Utilizadores' },
    { label: 'Candidaturas' }
  ]

  const columns: DataTableColumn[] = [
    { key: 'candidate', header: 'Candidato', width: 'min-w-[16rem]', mobile: 'title' },
    { key: 'contact', header: 'Contacto', width: 'min-w-[8rem]' },
    { key: 'status', header: 'Estado da candidatura', width: 'min-w-[8rem]' },
    { key: 'registeredAt', header: 'Recebida em', width: 'min-w-[8rem]' },
    { key: 'actions', header: 'Acções', srOnly: true, width: 'w-[4rem]', mobile: 'actions' }
  ]

  // Navegação
  const handleNavigation = (page: string) => {
    navigate(page)
  }

  // Handle Select
  const handleApplicationStatusChange = (valueSelected: string) => {
    if (valueSelected === '') {
      setFilters(prev => ({ ...prev, status: undefined })) // limpa filtro
    } else {
      setFilters(prev => ({
        ...prev,
        status: valueSelected as ApplicationEntity['status']
      }))
    }
  }


  // Abrir página de detalhe
  const openPageViewRow = (id: string) => {
    handleNavigation(`${routsNameMain.users.applications.viewStr}${id}`)
  }

  // Exclusão com confirmação
  async function handleDeleteRow(item: ApplicationInterface) {
    const name = `${item.first_name} ${item.last_name}`.trim()
    const confirmed = await confirm({
      title: `Eliminar a candidatura de ${name}?`,
      description:
        'A candidatura deixa de aparecer na lista. Esta acção não se pode desfazer.',
      confirmLabel: 'Eliminar candidatura',
      tone: 'danger'
    })
    if (!confirmed) return

    try {
      await deleteApplication.mutateAsync(item.id as string)
      showToast('success', `Candidatura de ${name} eliminada.`)
    } catch (error) {
      const message = mapFirebaseError(error)
      showToast(
        'error',
        `Não foi possível eliminar a candidatura. ${String(message)}`
      )
    }
  }

  // Tabela
  const rowsTable = useMemo(
    () =>
      applications?.map(item => (
        <TableRow
          key={item.id}
          rowItem={item}
          handleDeleteRow={handleDeleteRow}
          openPageViewRow={openPageViewRow}
        />
      )),
    [applications]
  )

  const isFiltered = search.active || filters?.status !== undefined

  // No create button: applications come from the website's form, so the
  // header ends with the export and leaves no gap.
  return (
    <ListPage
      header={{
        title: 'Candidaturas',
        description:
          'Consulte as candidaturas de quem quer ser motorista, enviadas pelo site.',
        breadcrumbs
      }}
      filters={
        <div className="w-full min-w-[12rem] max-w-[16rem]">
          <SelectSearchableCustom
            name="status"
            label="Estado da candidatura"
            options={applicationStatusOptions}
            onOptionChange={e => handleApplicationStatusChange(e as string)}
          />
        </div>
      }
      search={
        <SearchField
          label="Pesquisar candidaturas"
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
          fetchPage={(after, limit) =>
            fetchApplicationsPage({ filters, limit, after })
          }
          toRows={toApplicationExportRows}
          filename="applications"
          title="Candidaturas"
          searchRows={search.active ? applications : null}
        />
      }
      footer={
        <ListFooter
          count={count}
          searching={search.active}
          searchResults={applications.length}
          hasMore={!!list.hasNextPage}
          loadingMore={list.isFetchingNextPage}
          loadError={!search.active && !!list.error && list.items.length > 0}
          onLoadMore={() => list.fetchNextPage()}
        />
      }
    >
      <DataTable
        columns={columns}
        caption="Lista de candidaturas"
        state={{
          isLoading: isLoadingApplications,
          isError: isErrorApplications,
          onRetry: () => void retryApplications(),
          isEmpty: applications.length === 0
        }}
        empty={
          isFiltered
            ? {
                title: 'Nenhuma candidatura corresponde à pesquisa',
                description: 'Experimente outro termo ou retire os filtros.',
                filtered: true
              }
            : {
                title: 'Ainda não há candidaturas',
                description: 'As candidaturas enviadas pelo site aparecem aqui.'
              }
        }
      >
        {rowsTable}
      </DataTable>
    </ListPage>
  )
}
