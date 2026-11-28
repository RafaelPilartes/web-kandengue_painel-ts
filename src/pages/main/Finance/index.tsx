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
import { PageHeader } from '@/components/ui/page-header'
import { Panel } from '@/components/ui/panel'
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
import type { RideEntity } from '@/core/entities/Ride'
import type { WalletTopupRequestEntity } from '@/core/entities/WalletTopupRequest'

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
        title="Centro Financeiro"
        description="Totais do intervalo a partir dos resumos diários, e o extracto de corridas e carregamentos."
        breadcrumbs={[
          { label: 'Início', to: '/' },
          { label: 'Relatórios' },
          { label: 'Financeiro e Contabilidade' }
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
          />
        ) : (
          <TopupsTable
            rows={statement.topups.items}
            loading={statement.topups.isLoading}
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
      <p role="alert" className="text-sm text-primary-300 dark:text-primary-100">
        Não foi possível ler os totais. Tente outra vez.
      </p>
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
          label="Total pago pelos clientes"
          value={formatKwanza(cards.paid)}
          hint={
            cards.gross !== null
              ? `Bruto antes de descontos: ${formatKwanza(cards.gross)}`
              : undefined
          }
        />
        <StatCard label="Receita da empresa" value={formatKwanza(cards.company)} />
        <StatCard label="Ganhos dos motoristas" value={formatKwanza(cards.driver)} />
        <StatCard label="Fundo de pensão" value={formatKwanza(cards.pension)} />
        <StatCard label="Corridas concluídas" value={count(cards.ridesCompleted)} />
        <StatCard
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

function StatCard({
  label,
  value,
  hint
}: {
  label: string
  value: string
  hint?: string
}) {
  return (
    <div className="flex flex-col gap-1 rounded-md border border-gray-200 p-4 dark:border-gray-700">
      <h3 className="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
        {label}
      </h3>
      <p className="text-2xl font-bold tabular-nums text-dark dark:text-light">{value}</p>
      {hint && <p className="text-xs text-gray-500 dark:text-gray-400">{hint}</p>}
    </div>
  )
}

const TH = 'px-3 py-3 whitespace-nowrap'
const TD = 'px-3 py-3 whitespace-nowrap'

function When({ value }: { value?: Date | null }) {
  const dt = formatDateTimeFromFirestore(value)
  return (
    <>
      {dt.date} <span className="text-gray-400">{dt.time}</span>
    </>
  )
}

function TableShell({
  loading,
  empty,
  head,
  children
}: {
  loading: boolean
  empty: boolean
  head: string[]
  children: React.ReactNode
}) {
  if (loading) {
    return (
      <div className="flex justify-center py-8">
        <Spinner size={28} className="text-primary-200 animate-spin" />
      </div>
    )
  }
  if (empty) {
    return (
      <EmptyState
        title="Nada neste intervalo"
        description="Mude as datas ou retire o filtro de pessoa."
      />
    )
  }
  return (
    <div className="relative w-full overflow-x-auto">
      <table className="w-full text-sm text-left text-gray-500 dark:text-gray-400">
        <thead className="text-sm font-thin bg-gray-300/40 dark:bg-gray-500/40">
          <tr className="border-b dark:border-gray-700">
            {head.map((h, i) => (
              <th key={h} className={`${TH} ${i >= head.length - 4 ? 'text-right' : ''}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

function RidesTable({ rows, loading }: { rows: RideEntity[]; loading: boolean }) {
  return (
    <TableShell
      loading={loading}
      empty={rows.length === 0}
      head={['Concluída em', 'Corrida', 'Passageiro', 'Motorista', 'Total pago', 'Empresa', 'Motorista (ganho)', 'Fundo']}
    >
      {rows.map(r => (
        <tr key={r.id} className="border-b dark:border-gray-700">
          <td className={TD}><When value={r.completed_at} /></td>
          <td className={`${TD} font-mono text-xs`}>{r.id.slice(-8).toUpperCase()}</td>
          <td className={TD}>{r.user?.name ?? '—'}</td>
          <td className={TD}>{r.driver?.name ?? '—'}</td>
          <td className={`${TD} text-right tabular-nums`}>{formatKwanza(r.fare?.total ?? 0)}</td>
          <td className={`${TD} text-right tabular-nums`}>{formatKwanza(r.fare?.payouts?.company_earnings ?? 0)}</td>
          <td className={`${TD} text-right tabular-nums`}>{formatKwanza(r.fare?.payouts?.driver_earnings ?? 0)}</td>
          <td className={`${TD} text-right tabular-nums`}>{formatKwanza(r.fare?.payouts?.pension_fund ?? 0)}</td>
        </tr>
      ))}
    </TableShell>
  )
}

function TopupsTable({
  rows,
  loading
}: {
  rows: WalletTopupRequestEntity[]
  loading: boolean
}) {
  const { byId } = useEntitiesByIds('drivers', rows.map(r => r.user_id))
  return (
    <TableShell
      loading={loading}
      empty={rows.length === 0}
      head={['Data', 'Pedido', 'Motorista', 'Método', 'Estado', 'Valor']}
    >
      {rows.map(r => (
        <tr key={r.id} className="border-b dark:border-gray-700">
          <td className={TD}><When value={r.created_at} /></td>
          <td className={`${TD} font-mono text-xs`}>{r.id.slice(-8).toUpperCase()}</td>
          <td className={TD}>{byId.get(r.user_id)?.name ?? '—'}</td>
          <td className={TD}>{getWalletTopupMethodTypeLabel(r.method)}</td>
          <td className={TD}>{getWalletTopupStatusLabel(r.status)}</td>
          <td className={`${TD} text-right tabular-nums`}>{formatKwanza(r.amount)}</td>
        </tr>
      ))}
    </TableShell>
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
