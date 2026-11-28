import { Link, useNavigate } from 'react-router-dom'
import { AlertTriangle, RotateCcw, Wallet } from 'lucide-react'

import { PageHeader } from '@/components/ui/page-header'
import { Panel } from '@/components/ui/panel'
import { StatCard } from '@/components/ui/stat-card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DataTable, DataRow, type DataTableColumn } from '@/components/list/DataTable'
import { useLowBalanceViewModel } from '@/viewModels/LowBalanceViewModel'
import { formatKwanza } from '@/utils/number'
import { routsNameMain } from '@/constants/routsName'

const columns: DataTableColumn[] = [
  { key: 'driver', header: 'Motorista', width: 'min-w-[14rem]', mobile: 'title' },
  { key: 'balance', header: 'Saldo', align: 'right', width: 'min-w-[8rem]', mobile: 'meta', mobileLabel: true },
  { key: 'missing', header: 'Falta para o mínimo', align: 'right', width: 'min-w-[9rem]', mobile: 'meta', mobileLabel: true },
  { key: 'situation', header: 'Situação', width: 'min-w-[7rem]', mobile: 'meta' },
  { key: 'statement', header: 'Extracto', width: 'min-w-[8rem]', mobile: 'meta' }
]

/**
 * Who is below the dispatch minimum — and so **receives no rides**.
 *
 * `wallets.balance >= DRIVER_MIN_WALLET_BALANCE` is one of the filters of
 * `dispatch.ts`, next to the validated vehicle and the approved services. It
 * was the only one of the three with no screen: a stopped driver was found by
 * asking the driver.
 *
 * The view model is an L1 exception of the list guard and is not edited here,
 * so this page has no count footer and no error flag to read.
 */
export function BalancesPage() {
  const {
    emFalta,
    negativas,
    somaEmFalta,
    total,
    incomplete,
    scanLimit,
    minimo,
    isLoading,
    isError,
    refetch
  } = useLowBalanceViewModel()

  const navigate = useNavigate()

  const breadcrumbs = [
    { label: 'Financeiro' },
    { label: 'Saldos abaixo do mínimo' }
  ]

  return (
    <div className="flex h-full w-full flex-col gap-6">
      <PageHeader
        title="Saldos abaixo do mínimo"
        description={`Os motoristas com menos de ${formatKwanza(minimo)} na carteira não recebem corridas, mesmo com viatura validada e serviços aprovados.`}
        breadcrumbs={breadcrumbs}
      />

      {incomplete && !isLoading && (
        <p
          role="status"
          className="flex items-center gap-2 rounded-md border border-yellow-300 bg-yellow-50 px-4 py-3 text-sm text-yellow-800 dark:border-yellow-700 dark:bg-yellow-900/20 dark:text-yellow-200"
        >
          <AlertTriangle size={16} className="shrink-0" aria-hidden="true" />
          Só os primeiros {scanLimit} saldos são analisados, de {total}{' '}
          carteiras. A lista pode estar incompleta.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Abaixo do mínimo"
          value={`${emFalta.length} de ${total} carteiras`}
          tone={emFalta.length > 0 ? 'warning' : 'neutral'}
          query={{ isLoading, isError, onRetry: () => void refetch() }}
        />
        <StatCard
          label="Com saldo negativo"
          value={`${negativas} ${negativas === 1 ? 'carteira' : 'carteiras'}`}
          tone={negativas > 0 ? 'danger' : 'neutral'}
          query={{ isLoading, isError, onRetry: () => void refetch() }}
        />
        <StatCard
          label="Falta carregar, ao todo"
          value={formatKwanza(somaEmFalta)}
          query={{ isLoading, isError, onRetry: () => void refetch() }}
        />
      </div>

      <Panel
        title="Carteiras abaixo do mínimo"
        description="Do saldo mais em falta para o menos."
        actions={
          <Button
            variant="secondary"
            size="sm"
            icon={<RotateCcw size={14} aria-hidden="true" />}
            onClick={() => void refetch()}
          >
            Actualizar lista
          </Button>
        }
      >
        <DataTable
          columns={columns}
          caption="Motoristas com o saldo abaixo do mínimo"
          state={{
            isLoading,
            isError,
            isEmpty: emFalta.length === 0
          }}
          empty={{
            title: 'Nenhum motorista abaixo do mínimo',
            description: 'Todas as carteiras analisadas cobrem o mínimo para receber corridas.'
          }}
        >
          {emFalta.map(({ wallet, falta, negativo }) => {
            const saldo = typeof wallet.balance === 'number' ? wallet.balance : 0
            const driverId = wallet.user?.id

            return (
              <DataRow
                key={wallet.id}
                onOpen={
                  driverId
                    ? () => navigate(`${routsNameMain.users.drivers.viewStr}${driverId}`)
                    : undefined
                }
                label={`Abrir ${wallet.user?.name ?? 'motorista'}`}
              >
                <td className="px-3 py-3">
                  <span className="block text-sm font-semibold text-dark dark:text-light">
                    {wallet.user?.name ?? 'Sem motorista associado'}
                  </span>
                  <span className="block text-xs text-gray-500 dark:text-gray-400">
                    {wallet.user?.phone ?? '—'}
                  </span>
                </td>

                <td
                  className={`whitespace-nowrap px-3 py-3 text-right font-bold tabular-nums ${
                    negativo
                      ? 'text-primary-300 dark:text-primary-100'
                      : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {formatKwanza(saldo)}
                  {/* A missing balance counts as zero, as in the dispatch. */}
                  {typeof wallet.balance !== 'number' && (
                    <span className="block text-[11px] font-normal text-gray-500 dark:text-gray-400">
                      Sem saldo registado
                    </span>
                  )}
                </td>

                <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-gray-700 dark:text-gray-200">
                  {formatKwanza(falta)}
                </td>

                <td className="px-3 py-3">
                  {negativo ? (
                    <Badge tone="danger">Saldo negativo</Badge>
                  ) : (
                    <Badge tone="warning">Abaixo do mínimo</Badge>
                  )}
                </td>

                <td className="px-3 py-3">
                  {driverId ? (
                    <Link
                      to={`${routsNameMain.users.drivers.viewStr}${driverId}`}
                      className="inline-flex items-center gap-1 rounded text-sm font-medium text-primary-300 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200 dark:text-primary-100"
                    >
                      <Wallet size={14} aria-hidden="true" /> Ver extracto
                    </Link>
                  ) : (
                    <span className="text-xs text-gray-400">—</span>
                  )}
                </td>
              </DataRow>
            )
          })}
        </DataTable>

        {negativas > 0 && (
          <div className="flex flex-row items-start gap-2 rounded-md border border-red-200 bg-red-50 p-4 dark:border-red-800/50 dark:bg-red-900/20">
            <AlertTriangle
              size={16}
              aria-hidden="true"
              className="mt-0.5 shrink-0 text-red-600 dark:text-red-400"
            />
            <p className="text-sm text-gray-700 dark:text-gray-200">
              Um saldo negativo quer dizer que a comissão de uma corrida foi
              debitada sem haver saldo suficiente. É previsto: a corrida nunca
              é travada por falta de saldo. O motorista tem de carregar o que
              falta antes de voltar a receber corridas.
            </p>
          </div>
        )}
      </Panel>
    </div>
  )
}
