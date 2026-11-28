import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { routsNameMain } from '@/constants/routsName'
import type { WithdrawalStatus } from '@rafaelpilartes/kandengue-shared/types'
import {
  useWithdrawalsList,
  useWithdrawalsCount
} from '@/viewModels/WithdrawalViewModel'
import { ListFooter } from '@/components/ListFooter'
import { ListPage } from '@/components/list/ListPage'
import { DataTable, type DataTableColumn } from '@/components/list/DataTable'
import { SelectField } from '@/components/ui/field'
import { TableRowWithdrawal } from '@/components/table/TableRowWithdrawal'
import { STATUS } from '@/constants/statusLabels'

const columns: DataTableColumn[] = [
  { key: 'total', header: 'Valor', width: 'min-w-[10rem]', mobile: 'title' },
  { key: 'person', header: 'Utilizador', width: 'min-w-[12rem]', mobile: 'meta' },
  { key: 'bank', header: 'Banco', width: 'min-w-[8rem]', mobile: 'meta' },
  { key: 'status', header: 'Estado', width: 'min-w-[7rem]', mobile: 'meta' },
  {
    key: 'date',
    header: 'Pedido a',
    width: 'min-w-[10rem]',
    mobile: 'meta',
    mobileLabel: true
  }
]

const statusOptions = [
  { value: 'all', label: 'Todos os estados' },
  ...(Object.keys(STATUS.withdrawal) as WithdrawalStatus[]).map(s => ({
    value: s,
    label: STATUS.withdrawal[s].label
  }))
]

export function WithdrawalsPage() {
  const navigate = useNavigate()
  const [statusFilter, setStatusFilter] = useState<WithdrawalStatus | 'all'>(
    'all'
  )

  const filters = statusFilter === 'all' ? undefined : { status: statusFilter }
  const list = useWithdrawalsList(filters)
  const { data: count } = useWithdrawalsCount(filters)
  const withdrawals = list.items
  const isFiltered = statusFilter !== 'all'

  return (
    <ListPage
      header={{
        title: 'Saques de referência',
        description:
          'Reveja os pedidos de saque dos ganhos de referência: aprove, rejeite e marque como pagos.',
        breadcrumbs: [{ label: 'Referência' }, { label: 'Saques' }]
      }}
      filters={
        <div className="w-full min-w-[12rem] max-w-[16rem]">
          <SelectField
            label="Estado"
            value={statusFilter}
            onChange={e =>
              setStatusFilter(e.target.value as WithdrawalStatus | 'all')
            }
            options={statusOptions}
          />
        </div>
      }
      footer={
        <ListFooter
          count={count}
          searching={false}
          hasMore={!!list.hasNextPage}
          loadingMore={list.isFetchingNextPage}
          onLoadMore={() => list.fetchNextPage()}
        />
      }
    >
      <DataTable
        columns={columns}
        caption="Lista de saques de referência"
        state={{
          isLoading: list.isLoading,
          isError: !!list.error,
          onRetry: () => void list.refetch(),
          isEmpty: withdrawals.length === 0
        }}
        empty={
          isFiltered
            ? {
                title: 'Nenhum saque corresponde ao filtro',
                description: 'Escolha “Todos os estados” para ver todos.',
                filtered: true
              }
            : {
                title: 'Ainda não há pedidos de saque',
                description:
                  'Os pedidos feitos pelos utilizadores aparecem aqui.'
              }
        }
      >
        {withdrawals.map(w => (
          <TableRowWithdrawal
            key={w.id}
            rowItem={w}
            onView={id =>
              navigate(`${routsNameMain.referral.withdrawals.viewStr}${id}`)
            }
          />
        ))}
      </DataTable>
    </ListPage>
  )
}
