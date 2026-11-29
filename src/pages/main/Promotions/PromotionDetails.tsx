import { Link, useParams } from 'react-router-dom'
import { Edit2, Power, Tag, Users, TrendingUp } from 'lucide-react'
import { Bar } from 'react-chartjs-2'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend,
  Title
} from 'chart.js'
import { routsNameMain } from '@/constants/routsName'
import { formatKwanza, formatAmount } from '@/utils/number'
import { formatDateTimePtAo } from '@/utils/formatDateTime'
import { LoadMore } from '@/components/LoadMore'
import { CopyIdButton } from '@/components/CopyIdButton'
import { DetailPage } from '@/components/ui/detail-page'
import { Section } from '@/components/ui/panel'
import { StatCard } from '@/components/ui/stat-card'
import { StatusBadge } from '@/components/ui/status-badge'
import { PersonName } from '@/components/ui/entity-name'
import { Button } from '@/components/ui/button'
import { DataTable, type DataTableColumn } from '@/components/list/DataTable'
import {
  useAllowedUsersCount,
  useAllowedUsersList,
  usePromotionDetailViewModel,
  usePromotionUsageBreakdown,
  usePromotionUsagesByDay,
  usePromotionUsagesCount,
  usePromotionUsagesList
} from '@/viewModels/PromotionViewModel'
import { promotionStatusKey } from './promotionStatus'
import { useTogglePromotion } from './useTogglePromotion'

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend,
  Title
)

const usageColumns: DataTableColumn[] = [
  { key: 'user', header: 'Utilizador', width: 'min-w-[12rem]' },
  { key: 'ride', header: 'Corrida', width: 'min-w-[6rem]' },
  { key: 'status', header: 'Estado', width: 'min-w-[7rem]' },
  { key: 'discount', header: 'Desconto', width: 'min-w-[7rem]' },
  { key: 'updated', header: 'Actualizado em', width: 'min-w-[10rem]' }
]

function describeDiscount(
  type: 'percentage' | 'fixed' | 'free_ride',
  value: number
) {
  if (type === 'percentage') return `${value} % de desconto`
  if (type === 'fixed') return `${formatKwanza(value)} de desconto`
  return 'Corrida totalmente grátis'
}

export function PromotionDetailsPage() {
  const { code } = useParams<{ code: string }>()
  const { promotion, isLoading, error, refetch } =
    usePromotionDetailViewModel(code)
  const togglePromotion = useTogglePromotion()
  const usagesList = usePromotionUsagesList(code)
  const { data: usagesCount } = usePromotionUsagesCount(code)
  const { data: breakdown } = usePromotionUsageBreakdown(code)
  const { data: usageByDay } = usePromotionUsagesByDay(code)
  const hasSpecificUsers = !!promotion?.rules?.has_specific_users
  const { data: allowedCount } = useAllowedUsersCount(code, hasSpecificUsers)
  const allowedList = useAllowedUsersList(code, hasSpecificUsers)
  const usages = usagesList.items

  // Headline metrics use the authoritative shard counters
  // (used_count_approx/reserved_count_approx); the breakdown below is one
  // count per usage status.
  const total = promotion?.usage_limit_total
  const used = promotion?.used_count_approx ?? 0
  const reserved = promotion?.reserved_count_approx ?? 0
  const remaining = total !== undefined ? total - used - reserved : '∞'

  return (
    <DetailPage
      title={promotion?.code ?? 'Promoção'}
      backTo={routsNameMain.promotions.index}
      backLabel="Promoções"
      breadcrumbs={[
        { label: 'Promoções', to: routsNameMain.promotions.index },
        { label: promotion?.code ?? 'Promoção' }
      ]}
      status={
        promotion && (
          <StatusBadge domain="promotion" value={promotionStatusKey(promotion)} />
        )
      }
      description={
        promotion
          ? describeDiscount(promotion.type, promotion.value)
          : undefined
      }
      actions={
        promotion && (
          <>
            <Button
              variant={promotion.active ? 'danger' : 'secondary'}
              icon={<Power size={16} aria-hidden="true" />}
              onClick={() => void togglePromotion(promotion)}
              loading={togglePromotion.isPending}
              disabled={togglePromotion.isPending}
            >
              {promotion.active ? 'Desactivar promoção' : 'Activar promoção'}
            </Button>
            <Link
              to={`${routsNameMain.promotions.editStr}${promotion.code}`}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary-200 px-4 text-sm font-medium text-white transition-colors hover:bg-primary-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200"
            >
              <Edit2 size={16} aria-hidden="true" />
              Editar promoção
            </Link>
          </>
        )
      }
      loading={isLoading}
      loadingLabel="A carregar a promoção…"
      error={error ? { onRetry: () => void refetch() } : undefined}
      notFound={!isLoading && !promotion}
      notFoundTitle="Promoção não encontrada"
    >
      {promotion && (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <StatCard
              label="Usadas"
              value={formatAmount(used, { decimals: 0 })}
              icon={<Tag size={18} />}
            />
            <StatCard
              label="Reservadas"
              value={formatAmount(reserved, { decimals: 0 })}
              icon={<Users size={18} />}
              tone="warning"
            />
            <StatCard
              label="Utilizações restantes"
              value={
                typeof remaining === 'number'
                  ? formatAmount(remaining, { decimals: 0 })
                  : remaining
              }
              icon={<TrendingUp size={18} />}
              tone="brand"
            />
            <StatCard
              label="Limite total"
              value={
                total !== undefined ? formatAmount(total, { decimals: 0 }) : '∞'
              }
              icon={<Tag size={18} />}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Section
              title="Utilizações nos últimos 14 dias"
              className="lg:col-span-2"
            >
              <div className="relative h-64 w-full">
              <Bar
                data={{
                  labels: usageByDay?.labels ?? [],
                  datasets: [
                    {
                      label: 'Corridas com promoção',
                      data: usageByDay?.data ?? [],
                      backgroundColor: '#10B981'
                    }
                  ]
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { display: false } },
                  scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
                }}
              />
              </div>
            </Section>

            <div className="flex flex-col gap-4">
              <Section title="Estado das utilizações">
                <dl className="flex flex-col gap-2 text-sm">
                  <CountRow label="Usadas" value={breakdown?.used} />
                  <CountRow label="Reservadas" value={breakdown?.reserved} />
                  <CountRow label="Canceladas" value={breakdown?.cancelled} />
                  <CountRow label="Expiradas" value={breakdown?.expired} />
                </dl>
              </Section>

              {promotion.referral?.enabled && (
                <Section title="Referência">
                  <dl className="flex flex-col gap-2 text-sm">
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-gray-600 dark:text-gray-300">
                        Dono da referência
                      </dt>
                      <dd className="font-semibold text-dark dark:text-light">
                        <PersonName
                          collections={['users', 'drivers']}
                          id={promotion.referral.owner_user_id}
                        />
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-gray-600 dark:text-gray-300">
                        Tipo de recompensa
                      </dt>
                      <dd>
                        <StatusBadge
                          domain="rewardType"
                          value={promotion.referral.reward_type}
                        />
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-gray-600 dark:text-gray-300">
                        Recompensa
                      </dt>
                      <dd className="font-semibold text-dark dark:text-light">
                        {promotion.referral.reward_type === 'fixed'
                          ? formatKwanza(promotion.referral.reward_value)
                          : `${promotion.referral.reward_value} %`}
                      </dd>
                    </div>
                  </dl>
                </Section>
              )}

              {promotion.rules.has_specific_users && (
                <Section
                  title="Utilizadores autorizados"
                  description={
                    allowedCount === undefined
                      ? 'A contar…'
                      : `${formatAmount(allowedCount, { decimals: 0 })} utilizadores`
                  }
                >
                  <ul className="flex flex-col gap-1 text-sm text-gray-700 dark:text-gray-200">
                    {allowedList.items.map(u => (
                      <li key={u.id}>
                        <PersonName collections={['users', 'drivers']} id={u.user_id} />
                      </li>
                    ))}
                  </ul>
                  <LoadMore
                    hasMore={!!allowedList.hasNextPage}
                    loading={allowedList.isFetchingNextPage}
                    onClick={() => allowedList.fetchNextPage()}
                  />
                </Section>
              )}
            </div>
          </div>

          <Section
            title={`Utilizações recentes (${
              usagesCount === undefined
                ? '…'
                : formatAmount(usagesCount, { decimals: 0 })
            })`}
          >
            <DataTable
              columns={usageColumns}
              caption="Utilizações recentes da promoção"
              state={{
                isLoading: usagesList.isLoading,
                isError: !!usagesList.error,
                onRetry: () => void usagesList.refetch(),
                isEmpty: usages.length === 0
              }}
              empty={{
                title: 'Este código ainda não foi usado',
                description: 'As utilizações aparecem aqui assim que houver.'
              }}
            >
              {usages.map(u => (
                <tr key={u.id} className="transition-colors">
                  <td className="px-3 py-3 font-semibold text-dark dark:text-light">
                    <PersonName collections={['users', 'drivers']} id={u.user_id} />
                  </td>
                  <td className="px-3 py-3">
                    <CopyIdButton value={u.ride_id} label="ID da corrida" />
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge domain="promotionUsage" value={u.status} />
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">
                    {formatKwanza(u.discount_applied)}
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap text-xs">
                    {formatDateTimePtAo(u.updated_at)}
                  </td>
                </tr>
              ))}
            </DataTable>
            {usages.length > 0 && (
              <LoadMore
                hasMore={!!usagesList.hasNextPage}
                loading={usagesList.isFetchingNextPage}
                onClick={() => usagesList.fetchNextPage()}
              />
            )}
          </Section>
        </>
      )}
    </DetailPage>
  )
}

function CountRow({ label, value }: { label: string; value: number | undefined }) {
  return (
    <div className="flex items-center justify-between">
      <dt className="text-gray-600 dark:text-gray-300">{label}</dt>
      <dd className="font-semibold text-dark dark:text-light">
        {value === undefined ? '…' : formatAmount(value, { decimals: 0 })}
      </dd>
    </div>
  )
}
