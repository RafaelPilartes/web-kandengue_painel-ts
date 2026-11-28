import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { routsNameMain } from '@/constants/routsName'
import {
  usePromotionCodeSearch,
  usePromotionsCount,
  usePromotionsList,
  type PromotionStatusFilter,
  type PromotionTypeFilter
} from '@/viewModels/PromotionViewModel'
import { useSearchTerm } from '@/hooks/useSearchTerm'
import { ListFooter } from '@/components/ListFooter'
import { ListPage } from '@/components/list/ListPage'
import { DataTable, type DataTableColumn } from '@/components/list/DataTable'
import { Button } from '@/components/ui/button'
import { SearchField } from '@/components/ui/search-field'
import { SelectField } from '@/components/ui/field'
import { TableRowPromotion } from '@/components/table/TableRowPromotion'
import { useTogglePromotion } from './useTogglePromotion'

const columns: DataTableColumn[] = [
  { key: 'code', header: 'Código', width: 'min-w-[8rem]' },
  { key: 'type', header: 'Tipo', width: 'min-w-[8rem]' },
  { key: 'value', header: 'Desconto', width: 'min-w-[6rem]' },
  { key: 'usage', header: 'Utilizações', width: 'min-w-[6rem]' },
  { key: 'validity', header: 'Validade', width: 'min-w-[12rem]' },
  { key: 'status', header: 'Estado', width: 'min-w-[7rem]' },
  { key: 'actions', header: 'Acções', srOnly: true, width: 'w-[4rem]' }
]

const statusOptions: { value: PromotionStatusFilter; label: string }[] = [
  { value: 'all', label: 'Todos os estados' },
  { value: 'active', label: 'Activas' },
  { value: 'inactive', label: 'Inactivas' },
  { value: 'expired', label: 'Expiradas' }
]

const typeOptions: { value: PromotionTypeFilter; label: string }[] = [
  { value: 'all', label: 'Todos os tipos' },
  { value: 'percentage', label: 'Percentagem' },
  { value: 'fixed', label: 'Valor fixo' },
  { value: 'free_ride', label: 'Corrida grátis' }
]

export function PromotionsPage() {
  const navigate = useNavigate()
  const [statusFilter, setStatusFilter] =
    useState<PromotionStatusFilter>('all')
  const [typeFilter, setTypeFilter] = useState<PromotionTypeFilter>('all')
  const search = useSearchTerm()
  const togglePromotion = useTogglePromotion()

  const list = usePromotionsList({
    status: statusFilter,
    type: typeFilter,
    enabled: !search.active
  })
  const { data: count } = usePromotionsCount(statusFilter, typeFilter)
  const found = usePromotionCodeSearch(search.active ? search.debounced : '')

  const promotions = search.active ? (found.data ?? []) : list.items
  const isLoading = search.active ? found.isLoading : list.isLoading
  const isError = search.active ? found.isError : !!list.error
  const retry = search.active ? found.refetch : list.refetch
  const isFiltered =
    search.active || statusFilter !== 'all' || typeFilter !== 'all'

  const goCreate = () => navigate(routsNameMain.promotions.create)

  return (
    <ListPage
      header={{
        title: 'Promoções',
        description:
          'Consulte, crie e edite os códigos promocionais e as promoções de referência.',
        breadcrumbs: [{ label: 'Promoções' }]
      }}
      filters={
        <>
          <div className="w-full min-w-[12rem] max-w-[16rem]">
            <SelectField
              label="Estado"
              value={statusFilter}
              onChange={e =>
                setStatusFilter(e.target.value as PromotionStatusFilter)
              }
              // The type filter has an index only without a status filter.
              disabled={typeFilter !== 'all'}
              title={
                typeFilter !== 'all'
                  ? 'Escolha “Todos os tipos” para filtrar por estado'
                  : undefined
              }
              options={statusOptions}
            />
          </div>
          <div className="w-full min-w-[12rem] max-w-[16rem]">
            <SelectField
              label="Tipo"
              value={typeFilter}
              onChange={e =>
                setTypeFilter(e.target.value as PromotionTypeFilter)
              }
              disabled={statusFilter !== 'all'}
              title={
                statusFilter !== 'all'
                  ? 'Escolha “Todos os estados” para filtrar por tipo'
                  : undefined
              }
              options={typeOptions}
            />
          </div>
        </>
      }
      search={
        <SearchField
          label="Pesquisar promoções"
          placeholder="Pesquisar pelo código exacto"
          onChange={e => search.setTerm(e.target.value)}
        />
      }
      primaryAction={
        <Button icon={<Plus size={16} aria-hidden="true" />} onClick={goCreate}>
          Criar promoção
        </Button>
      }
      footer={
        <ListFooter
          count={count}
          searching={search.active}
          searchResults={promotions.length}
          hasMore={!!list.hasNextPage}
          loadingMore={list.isFetchingNextPage}
          onLoadMore={() => list.fetchNextPage()}
        />
      }
    >
      <DataTable
        columns={columns}
        caption="Lista de promoções"
        state={{
          isLoading,
          isError,
          onRetry: () => void retry(),
          isEmpty: promotions.length === 0
        }}
        empty={
          isFiltered
            ? {
                title: 'Nenhuma promoção corresponde aos filtros',
                description:
                  'Experimente outro código ou retire os filtros para ver todas.',
                filtered: true
              }
            : {
                title: 'Ainda não há promoções',
                description: 'As promoções criadas aparecem aqui.',
                action: (
                  <Button
                    icon={<Plus size={16} aria-hidden="true" />}
                    onClick={goCreate}
                  >
                    Criar promoção
                  </Button>
                )
              }
        }
      >
        {promotions.map(p => (
          <TableRowPromotion
            key={p.code}
            rowItem={p}
            onView={code =>
              navigate(`${routsNameMain.promotions.viewStr}${code}`)
            }
            onEdit={code =>
              navigate(`${routsNameMain.promotions.editStr}${code}`)
            }
            onToggle={item => void togglePromotion(item)}
          />
        ))}
      </DataTable>
    </ListPage>
  )
}
