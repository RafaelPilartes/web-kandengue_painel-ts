import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { AD_STATUSES, AD_STATUS_LABELS, AD_TYPES, AD_TYPE_LABELS } from '@rafaelpilartes/kandengue-shared/constants'
import { routsNameMain } from '@/constants/routsName'
import {
  useAdsCount,
  useAdsList,
  useAdsSearch,
  type AdStatusFilter,
  type AdTypeFilter
} from '@/viewModels/AdViewModel'
import { useSearchTerm } from '@/hooks/useSearchTerm'
import { ListFooter } from '@/components/ListFooter'
import { ListPage } from '@/components/list/ListPage'
import { DataTable, type DataTableColumn } from '@/components/list/DataTable'
import { Button } from '@/components/ui/button'
import { SearchField } from '@/components/ui/search-field'
import { SelectField } from '@/components/ui/field'
import { TableRowAd } from '@/components/table/TableRowAd'

const columns: DataTableColumn[] = [
  { key: 'ad', header: 'Anúncio', width: 'min-w-[16rem]', mobile: 'title' },
  { key: 'type', header: 'Tipo', width: 'min-w-[9rem]', mobile: 'meta' },
  { key: 'status', header: 'Estado', width: 'min-w-[7rem]', mobile: 'meta' },
  { key: 'period', header: 'Período', width: 'min-w-[12rem]', mobile: 'meta' },
  { key: 'priority', header: 'Prioridade', width: 'min-w-[6rem]', mobile: 'meta', mobileLabel: true },
  { key: 'views', header: 'Vistas', width: 'min-w-[5rem]', mobile: 'meta', mobileLabel: true },
  { key: 'ctr', header: 'CTR', width: 'min-w-[5rem]', mobile: 'meta', mobileLabel: true }
]

const statusOptions: { value: AdStatusFilter; label: string }[] = [
  { value: 'all', label: 'Todos os estados' },
  ...AD_STATUSES.map(s => ({ value: s, label: AD_STATUS_LABELS[s] }))
]

const typeOptions: { value: AdTypeFilter; label: string }[] = [
  { value: 'all', label: 'Todos os tipos' },
  ...AD_TYPES.map(t => ({ value: t, label: AD_TYPE_LABELS[t] }))
]

export function AdsPage() {
  const navigate = useNavigate()
  const [statusFilter, setStatusFilter] = useState<AdStatusFilter>('all')
  const [typeFilter, setTypeFilter] = useState<AdTypeFilter>('all')
  const search = useSearchTerm()

  const list = useAdsList({
    status: statusFilter,
    type: typeFilter,
    enabled: !search.active
  })
  const { data: count } = useAdsCount(statusFilter, typeFilter)
  const found = useAdsSearch(search.active ? search.debounced : '', statusFilter)

  const ads = search.active ? (found.data ?? []) : list.items
  const isLoading = search.active ? found.isLoading : list.isLoading
  const isError = search.active ? found.isError : !!list.error
  const retry = search.active ? found.refetch : list.refetch
  const isFiltered =
    search.active || statusFilter !== 'all' || typeFilter !== 'all'

  const goCreate = () => navigate(routsNameMain.ads.create)

  return (
    <ListPage
      header={{
        title: 'Publicidade',
        description:
          'Anúncios que aparecem na página inicial da app do passageiro. Abra um anúncio para ver o resultado, as estatísticas e editar.',
        breadcrumbs: [{ label: 'Promoções' }, { label: 'Publicidade' }]
      }}
      filters={
        <>
          <div className="w-full min-w-[12rem] max-w-[16rem]">
            <SelectField
              label="Estado"
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value as AdStatusFilter)}
              options={statusOptions}
            />
          </div>
          <div className="w-full min-w-[12rem] max-w-[16rem]">
            <SelectField
              label="Tipo"
              value={typeFilter}
              onChange={e => setTypeFilter(e.target.value as AdTypeFilter)}
              // The name search has an index with the status only.
              disabled={search.active}
              title={
                search.active
                  ? 'A pesquisa não combina com o tipo. Limpe a pesquisa para filtrar por tipo.'
                  : undefined
              }
              options={typeOptions}
            />
          </div>
        </>
      }
      search={
        <SearchField
          label="Pesquisar anúncios"
          placeholder="Pesquisar pelo nome interno ou pelo ID"
          onChange={e => search.setTerm(e.target.value)}
        />
      }
      primaryAction={
        <Button icon={<Plus size={16} aria-hidden="true" />} onClick={goCreate}>
          Novo anúncio
        </Button>
      }
      footer={
        <ListFooter
          count={count}
          searching={search.active}
          searchResults={ads.length}
          hasMore={!!list.hasNextPage}
          loadingMore={list.isFetchingNextPage}
          onLoadMore={() => list.fetchNextPage()}
        />
      }
    >
      <DataTable
        columns={columns}
        caption="Lista de anúncios"
        state={{
          isLoading,
          isError,
          onRetry: () => void retry(),
          isEmpty: ads.length === 0
        }}
        empty={
          isFiltered
            ? {
                title: 'Nenhum anúncio corresponde aos filtros',
                description:
                  'Experimente outro nome ou retire os filtros para ver todos.',
                filtered: true
              }
            : {
                title: 'Ainda não há anúncios',
                description:
                  'Crie o primeiro anúncio para o mostrar aos passageiros.',
                action: (
                  <Button
                    icon={<Plus size={16} aria-hidden="true" />}
                    onClick={goCreate}
                  >
                    Novo anúncio
                  </Button>
                )
              }
        }
      >
        {ads.map(ad => (
          <TableRowAd
            key={ad.id}
            rowItem={ad}
            onView={id => navigate(`${routsNameMain.ads.viewStr}${id}`)}
          />
        ))}
      </DataTable>
    </ListPage>
  )
}
