import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import swal from 'sweetalert'
import { IoSearchSharp } from 'react-icons/io5'
import { Spinner } from 'phosphor-react'

// Components
import TableRow from '@/components/table/TableRowApplication'
import { Breadcrumbs } from '@/components/Breadcrumbs'
import ExportToExcel from '@/components/ExportToExcel'
import { ListFooter } from '@/components/ListFooter'
import { InputWithButton } from '@/components/input/InputWithButton'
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
  useApplicationSearch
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
  const { data: count } = useApplicationCount(filters)
  const found = useApplicationSearch(search.active ? search.debounced : '', filters)

  const applications = search.active ? (found.data ?? []) : list.items
  const isLoadingApplications = search.active ? found.isLoading : list.isLoading
  const dataToExport = useMemo(() => toApplicationExportRows(applications), [applications])

  // Consts
  const namePageUppercase = 'Candidaturas'
  const namePageLowercase = 'candidaturas'

  const itemsBreadcrumbs = [
    { label: 'Início', to: routsNameMain.home },
    { label: namePageUppercase, to: routsNameMain.users.applications.index },
    { label: 'Listagem' }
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
  function handleDeleteRow(id: string) {
    swal({
      title: 'Tem certeza?',
      text: 'Uma vez excluído, você não poderá recuperar!',
      buttons: ['Cancelar', 'Confirmar'],
      icon: 'warning',
      dangerMode: true
    }).then(async willDelete => {
      if (willDelete) {
        deleteApplication.mutate(id)
      } else {
        swal('O registro está seguro!', { icon: 'error' })
      }
    })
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
          options={applicationStatusOptions}
          onOptionChange={e => handleApplicationStatusChange(e as string)}
        />
      </div>
      <div className="w-full flex flex-row justify-between items-end max-w-s-960:flex-col max-w-s-960:items-start gap-2">
        <div className="flex flex-row gap-4 items-center max-w-s-640:flex-col max-w-s-640:items-start">
          <ExportToExcel
            data={dataToExport}
            filename="candidaturas"
            sheetName="Candidaturas"
            titlePage="Lista de Candidaturas"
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
              {isLoadingApplications ? (
                <tr>
                  <td colSpan={7} className="text-center py-6">
                    <Spinner
                      size={28}
                      className="text-primary-200 animate-spin"
                    />
                  </td>
                </tr>
              ) : applications?.length ? (
                <>{rowsTable}</>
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
            searchResults={applications.length}
            hasMore={!!list.hasNextPage}
            loadingMore={list.isFetchingNextPage}
            onLoadMore={() => list.fetchNextPage()}
          />
        </div>
      </div>
    </div>
  )
}
