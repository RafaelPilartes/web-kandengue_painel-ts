import { useMemo, useState } from 'react'
import { Download } from 'lucide-react'
import { Spinner } from 'phosphor-react'
import { luandaDayOf } from '@rafaelpilartes/kandengue-shared/functions'
import { DatePickerCustom } from '@/components/selects/DatePickerCustom'
import {
  EntitySearchSelect,
  type PickedEntity
} from '@/components/selects/EntitySearchSelect'
import { ListFooter } from '@/components/ListFooter'
import { AppModal } from '@/components/modal/AppModal'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { StatCard } from '@/components/ui/stat-card'
import { PageHeader } from '@/components/ui/page-header'
import { Panel } from '@/components/ui/panel'
import { DataRow, DataTable, type DataTableColumn } from '@/components/list/DataTable'
import { Segmented } from '@/components/ui/segmented'
import { useEntitiesByIds } from '@/hooks/useEntitiesByIds'
import {
  exportStatementRange,
  rangeProblem,
  useFinanceCards,
  useFinanceStatement,
  type StatementTab
} from '@/viewModels/FinanceViewModel'
import { formatAmount, formatKwanza } from '@/utils/number'
import { formatDateTimeFromFirestore } from '@/utils/date'
import { updatedAtLabel } from '@/utils/dailyMetrics'
import { EXPORT_ROW_CAP } from '@/utils/rangeExport'
import {
  getWalletTopupMethodTypeLabel,
  getWalletTopupStatusLabel
} from '@/utils/gettersLabels'
import { showToast } from '@/utils/toasts'
import { RideMovementDrawer } from './MovementDrawer'
import { TopupReviewDrawer } from '@/pages/main/Finances/components/TopupReviewDrawer'
import type { RideEntity } from '@/core/entities/Ride'
import type { WalletTopupRequestEntity } from '@/core/entities/WalletTopupRequest'
import type { WalletTopupRequestInterface } from '@/interfaces/IWalletTopupRequest'

const count = (n: number) => formatAmount(n, { decimals: 0 })

export function FinancePage() {
  const today = useMemo(() => luandaDayOf(new Date()), [])
  const [from, setFrom] = useState(`${today.slice(0, 8)}01`)
  const [to, setTo] = useState(today)
  const [person, setPerson] = useState<PickedEntity | null>(null)
  const [pickedTab, setPickedTab] = useState<StatementTab>('rides')
  const [exportOpen, setExportOpen] = useState(false)

  const problem = rangeProblem(from, to)
  const valid = problem === null

  const cardsQuery = useFinanceCards({ from, to, person, valid })
  const statement = useFinanceStatement({
    tab: pickedTab,
    from,
    to,
    person,
    valid
  })
  // A passenger has no top-ups: the tab is off and the rides tab shows.
  const tab: StatementTab =
    pickedTab === 'topups' && !statement.topupsAvailable ? 'rides' : pickedTab

  const exportCount = tab === 'rides' ? statement.ridesCount : statement.topupsCount

  return (
    <div className="w-full flex flex-col gap-6">
      <PageHeader
        title="Relatórios financeiros"
        description="Totais do intervalo a partir dos resumos diários, e o extracto de corridas e carregamentos."
        breadcrumbs={[
          { label: 'Financeiro' },
          { label: 'Relatórios financeiros' }
        ]}
      />

      <Panel>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 items-end">
          <DatePickerCustom
            htmlFor="date-start"
            label="Data de início"
            selectedValue={from}
            onChange={setFrom}
          />
          <DatePickerCustom
            htmlFor="date-end"
            label="Data de fim"
            selectedValue={to}
            onChange={setTo}
          />
          <div className="sm:col-span-2">
            <EntitySearchSelect
              id="finance-person"
              label="Filtrar por pessoa"
              entity={['drivers', 'users']}
              value={person?.id ?? null}
              onChange={(_ids, picked) => setPerson(picked[0] ?? null)}
            />
          </div>
        </div>
        {problem && (
          <p role="alert" className="text-sm text-primary-300 dark:text-primary-100">
            {problem}
          </p>
        )}
      </Panel>

      <Panel
        title={person ? `Totais de ${person.name ?? 'pessoa escolhida'}` : 'Totais do intervalo'}
      >
        <Cards query={cardsQuery} person={person} valid={valid} />
      </Panel>

      <Panel
        title="Extracto"
        actions={
          <Button
            variant="secondary"
            size="sm"
            icon={<Download size={16} />}
            disabled={!valid || !exportCount}
            onClick={() => setExportOpen(true)}
          >
            Exportar intervalo
          </Button>
        }
      >
        <div className="flex flex-col gap-2">
          <Segmented<StatementTab>
            label="Extracto"
            value={tab}
            onChange={setPickedTab}
            options={[
              {
                value: 'rides',
                label: 'Corridas concluídas',
                count: statement.ridesCount
              },
              {
                value: 'topups',
                label: 'Carregamentos',
                count: statement.topupsCount,
                disabled: !statement.topupsAvailable
              }
            ]}
          />
          {!statement.topupsAvailable && (
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Os passageiros não têm carregamentos.
            </p>
          )}
          {tab === 'topups' && (
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Lista os pedidos pela data do pedido; o cartão soma o valor creditado pela data
              do crédito.
            </p>
          )}
        </div>

        {!valid ? (
          <EmptyState title="Intervalo inválido" description={problem ?? undefined} />
        ) : tab === 'rides' ? (
          <RidesTable
            rows={statement.rides.items}
            loading={statement.rides.isLoading}
            error={statement.rides.error}
            onRetry={() => void statement.rides.refetch()}
          />
        ) : (
          <TopupsTable
            rows={statement.topups.items}
            loading={statement.topups.isLoading}
            error={statement.topups.error}
            onRetry={() => void statement.topups.refetch()}
          />
        )}

        {valid && (
          <ListFooter
            count={exportCount}
            searching={false}
            hasMore={!!(tab === 'rides' ? statement.rides : statement.topups).hasNextPage}
            loadingMore={
              (tab === 'rides' ? statement.rides : statement.topups).isFetchingNextPage
            }
            onLoadMore={() =>
              (tab === 'rides' ? statement.rides : statement.topups).fetchNextPage()
            }
          />
        )}
      </Panel>

      <ExportModal
        isOpen={exportOpen}
        onClose={() => setExportOpen(false)}
        tab={tab}
        total={exportCount}
        from={from}
        to={to}
        person={person}
      />
    </div>
  )
}

type CardsQuery = ReturnType<typeof useFinanceCards>

/** The cards sit inside a Panel of the same background: the border keeps them visible. */
const CARD_BORDER = 'border border-gray-200 dark:border-gray-700'

function Cards({
  query,
  person,
  valid
}: {
  query: CardsQuery
  person: PickedEntity | null
  valid: boolean
}) {
  if (!valid) {
    return <p className="text-sm text-gray-500 dark:text-gray-400">Escolha um intervalo válido.</p>
  }
  if (query.error) {
    return (
      <EmptyState
        variant="error"
        compact
        title="Não foi possível ler os totais"
        description="Os valores não estão disponíveis. Tente outra vez."
        onRetry={query.refetch}
      />
    )
  }
  const { cards } = query
  if (query.isLoading || !cards) {
    return (
      <div className="flex items-center gap-3 py-6 text-sm text-gray-500 dark:text-gray-400">
        <Spinner size={24} className="animate-spin text-primary-200" />
        A calcular os totais…
      </div>
    )
  }

  const topups =
    query.topupsNotApplicable || cards.topupsTotal === null
      ? '—'
      : formatKwanza(cards.topupsTotal)
  const topupsHint = query.topupsNotApplicable
    ? 'Os passageiros não têm carregamentos.'
    : 'Valor creditado nas carteiras'

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          className={CARD_BORDER}
          label="Total pago pelos clientes"
          tone="brand"
          value={formatKwanza(cards.paid)}
          hint={
            cards.gross !== null
              ? `Bruto antes de descontos: ${formatKwanza(cards.gross)}`
              : undefined
          }
        />
        <StatCard className={CARD_BORDER} label="Receita da empresa" value={formatKwanza(cards.company)} />
        <StatCard className={CARD_BORDER} label="Ganhos dos motoristas" value={formatKwanza(cards.driver)} />
        <StatCard className={CARD_BORDER} label="Fundo de pensão" value={formatKwanza(cards.pension)} />
        <StatCard className={CARD_BORDER} label="Corridas concluídas" value={count(cards.ridesCompleted)} />
        <StatCard
          className={CARD_BORDER}
          label="Carregamentos"
          value={topups}
          hint={
            cards.topupsCount !== null && !query.topupsNotApplicable
              ? `${topupsHint} · ${count(cards.topupsCount)} movimentos`
              : topupsHint
          }
        />
      </div>
      {query.gapWarning && (
        <p role="status" className="text-xs font-medium text-amber-700 dark:text-amber-400">
          {query.gapWarning}
        </p>
      )}
      <p className="text-xs text-gray-500 dark:text-gray-400">
        {person
          ? 'Totais calculados agora, directamente das corridas desta pessoa.'
          : query.computedAt
            ? updatedAtLabel(query.computedAt)
            : 'Ainda não há resumos calculados para este intervalo.'}
      </p>
    </div>
  )
}

function When({ value }: { value?: Date | null }) {
  const dt = formatDateTimeFromFirestore(value)
  return (
    <>
      {dt.date} <span className="text-gray-400">{dt.time}</span>
    </>
  )
}

const TD = 'px-3 py-3 whitespace-nowrap'

const RIDE_COLUMNS: DataTableColumn[] = [
  { key: 'people', header: 'Passageiro e motorista', mobile: 'title' },
  { key: 'when', header: 'Concluída em' },
  { key: 'paid', header: 'Total pago', align: 'right', mobileLabel: true },
  { key: 'driver', header: 'Ganho do motorista', align: 'right', mobileLabel: true },
  { key: 'company', header: 'Empresa', align: 'right', mobileLabel: true }
]

const TOPUP_COLUMNS: DataTableColumn[] = [
  { key: 'driver', header: 'Motorista', mobile: 'title' },
  { key: 'when', header: 'Data' },
  { key: 'method', header: 'Método' },
  { key: 'status', header: 'Estado' },
  { key: 'amount', header: 'Valor', align: 'right', mobileLabel: true }
]

const NOTHING = {
  title: 'Nada neste intervalo',
  description: 'Mude as datas ou retire o filtro de pessoa.'
}

function RidesTable({
  rows,
  loading,
  error,
  onRetry
}: {
  rows: RideEntity[]
  loading: boolean
  error: unknown
  onRetry: () => void
}) {
  const [open, setOpen] = useState<RideEntity | null>(null)
  return (
    <>
      <DataTable
        columns={RIDE_COLUMNS}
        caption="Corridas concluídas do intervalo"
        state={{
          isLoading: loading,
          // With rows already read, a failed "load more" must not hide them.
          isError: !!error && rows.length === 0,
          onRetry,
          isEmpty: rows.length === 0
        }}
        empty={NOTHING}
      >
        {rows.map(r => (
          <DataRow
            key={r.id}
            onOpen={() => setOpen(r)}
            label={`Abrir a corrida de ${r.user?.name ?? 'passageiro'}`}
          >
            <td className="px-3 py-3">
              <div className="flex min-w-0 flex-col">
                <span className="text-sm font-semibold text-dark dark:text-light">
                  {r.user?.name ?? '—'}
                </span>
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  Motorista: {r.driver?.name ?? '—'}
                </span>
              </div>
            </td>
            <td className={TD}><When value={r.completed_at} /></td>
            <td className={`${TD} text-right tabular-nums`}>{formatKwanza(r.fare?.total ?? 0)}</td>
            <td className={`${TD} text-right tabular-nums`}>{formatKwanza(r.fare?.payouts?.driver_earnings ?? 0)}</td>
            <td className={`${TD} text-right tabular-nums`}>{formatKwanza(r.fare?.payouts?.company_earnings ?? 0)}</td>
          </DataRow>
        ))}
      </DataTable>
      {open && <RideMovementDrawer ride={open} onClose={() => setOpen(null)} />}
    </>
  )
}

function TopupsTable({
  rows,
  loading,
  error,
  onRetry
}: {
  rows: WalletTopupRequestEntity[]
  loading: boolean
  error: unknown
  onRetry: () => void
}) {
  const { byId } = useEntitiesByIds('drivers', rows.map(r => r.user_id))
  const [open, setOpen] = useState<WalletTopupRequestEntity | null>(null)
  return (
    <>
      <DataTable
        columns={TOPUP_COLUMNS}
        caption="Carregamentos do intervalo"
        state={{
          isLoading: loading,
          isError: !!error && rows.length === 0,
          onRetry,
          isEmpty: rows.length === 0
        }}
        empty={NOTHING}
      >
        {rows.map(r => {
          const name = byId.get(r.user_id)?.name ?? '—'
          return (
            <DataRow
              key={r.id}
              onOpen={() => setOpen(r)}
              label={`Abrir o carregamento de ${name}`}
            >
              <td className={`${TD} font-semibold text-dark dark:text-light`}>{name}</td>
              <td className={TD}><When value={r.created_at} /></td>
              <td className={TD}>{getWalletTopupMethodTypeLabel(r.method)}</td>
              <td className={TD}>{getWalletTopupStatusLabel(r.status)}</td>
              <td className={`${TD} text-right tabular-nums`}>{formatKwanza(r.amount)}</td>
            </DataRow>
          )
        })}
      </DataTable>
      {open && (
        <TopupReviewDrawer
          readOnly
          item={open as unknown as WalletTopupRequestInterface}
          driverName={byId.get(open.user_id)?.name ?? '—'}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  )
}

function ExportModal({
  isOpen,
  onClose,
  tab,
  total,
  from,
  to,
  person
}: {
  isOpen: boolean
  onClose: () => void
  tab: StatementTab
  total: number | undefined
  from: string
  to: string
  person: PickedEntity | null
}) {
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState(0)
  const what = tab === 'rides' ? 'corridas concluídas' : 'carregamentos'
  const over = total !== undefined && total > EXPORT_ROW_CAP

  const run = async () => {
    setRunning(true)
    setProgress(0)
    try {
      const out = await exportStatementRange({ tab, from, to, person, onProgress: setProgress })
      showToast(
        out.truncated ? 'warning' : 'success',
        out.truncated
          ? `Exportadas as primeiras ${count(out.rows)} linhas. Reduza o intervalo para exportar tudo.`
          : `Exportadas ${count(out.rows)} linhas.`
      )
      onClose()
    } catch {
      showToast('error', 'Não foi possível exportar. Tente outra vez.')
    } finally {
      setRunning(false)
    }
  }

  return (
    <AppModal
      isOpen={isOpen}
      onClose={() => (running ? undefined : onClose())}
      variant="center"
      size="sm"
      title="Exportar intervalo"
      description={`${from} a ${to}`}
      footer={
        <>
          <Button variant="ghost" disabled={running} onClick={onClose}>
            Cancelar
          </Button>
          <Button loading={running} disabled={!total} onClick={run}>
            Exportar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-2 text-sm text-gray-700 dark:text-gray-200">
        {running ? (
          <p role="status">A exportar… {count(progress)} linhas</p>
        ) : (
          <>
            <p>
              Vão ser exportadas {total === undefined ? 'as' : count(Math.min(total, EXPORT_ROW_CAP))}{' '}
              {what} do intervalo, num ficheiro .xlsx.
            </p>
            {over && (
              <p className="text-primary-300 dark:text-primary-100">
                O intervalo tem {count(total!)} linhas e o máximo por exportação é{' '}
                {count(EXPORT_ROW_CAP)}. Reduza o intervalo para exportar tudo.
              </p>
            )}
          </>
        )}
      </div>
    </AppModal>
  )
}
