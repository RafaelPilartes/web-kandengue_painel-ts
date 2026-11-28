import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { DataTable, type DataTableColumn } from '@/components/list/DataTable'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/page-header'
import { Panel } from '@/components/ui/panel'
import { useConfirm } from '@/hooks/useConfirm'
import { routsNameMain } from '@/constants/routsName'
import { usePricingRulesViewModel } from '@/viewModels/PricingViewModel'
import { showToast } from '@/utils/toasts'
import {
  RIDE_TYPE_LABELS,
  VEHICLE_TYPE_LABELS
} from '@rafaelpilartes/kandengue-shared/constants'
import { formatKwanza } from '@/utils/number'
import type { PricingRuleInterface } from '@rafaelpilartes/kandengue-shared/interfaces'
import { WEATHER_LABELS, DAY_LABELS } from './ruleLabels'

// Regras de acréscimo: condicionais (hora, dia, clima), com âmbito por
// região, tipo de corrida e veículo. Sem veículo aplicam-se a motas e
// carros; uma regra só para motas preenche o campo.

function scopeSummary(rule: PricingRuleInterface): string {
  const parts: string[] = []
  if (rule.scope.regions?.length) parts.push(rule.scope.regions.join(', '))
  if (rule.scope.ride_types?.length)
    parts.push(rule.scope.ride_types.map(t => RIDE_TYPE_LABELS[t]).join(', '))
  if (rule.scope.vehicle_types?.length)
    parts.push(rule.scope.vehicle_types.map(v => VEHICLE_TYPE_LABELS[v]).join(', '))
  return parts.length ? parts.join(' · ') : 'Tudo'
}

function conditionsSummary(rule: PricingRuleInterface): string {
  const parts: string[] = []
  if (rule.conditions.weather?.length)
    parts.push(rule.conditions.weather.map(w => WEATHER_LABELS[w]).join('/'))
  if (rule.conditions.days_of_week?.length)
    parts.push(rule.conditions.days_of_week.map(d => DAY_LABELS[d]).join(', '))
  if (rule.conditions.time_windows?.length)
    parts.push(rule.conditions.time_windows.map(w => `${w.start_time}–${w.end_time}`).join(', '))
  return parts.join(' · ')
}

function effectAmount(rule: PricingRuleInterface): string {
  return rule.effect.kind === 'percent'
    ? `+${rule.effect.value} % de partida + km`
    : `+${formatKwanza(rule.effect.value)}`
}

function effectShare(rule: PricingRuleInterface): string {
  return rule.surcharge_driver_share === null
    ? 'Repartição normal do perfil'
    : `${rule.surcharge_driver_share} % ao motorista`
}

/** The stack group in words; a group nobody named shows as written. */
const GROUP_LABELS: Record<string, string> = {
  weather: 'Clima',
  peak: 'Hora de ponta'
}

export function PricingRulesPage() {
  const { rules, loading, error, refetch, deleteRule } = usePricingRulesViewModel()
  const confirm = useConfirm()
  const navigate = useNavigate()

  const sorted = useMemo(
    () =>
      [...rules].sort(
        (a, b) => a.stack_group.localeCompare(b.stack_group) || b.priority - a.priority
      ),
    [rules]
  )

  const handleDelete = async (rule: PricingRuleInterface) => {
    const confirmed = await confirm({
      title: `Apagar a regra "${rule.name}"?`,
      description:
        'A regra deixa de somar acréscimo nas cotações novas. Esta acção não se pode desfazer.',
      confirmLabel: 'Apagar regra',
      tone: 'danger'
    })
    if (!confirmed) return
    try {
      await deleteRule.mutateAsync(rule)
      showToast('success', `Regra "${rule.name}" apagada.`)
    } catch (err) {
      showToast('error', (err as Error).message || 'Não foi possível apagar a regra.')
    }
  }

  const columns: DataTableColumn[] = [
    { key: 'name', header: 'Regra', width: 'min-w-[14rem]' },
    { key: 'when', header: 'Quando', width: 'min-w-[12rem]' },
    { key: 'how', header: 'Quanto soma', width: 'min-w-[10rem]' },
    { key: 'scope', header: 'Onde', width: 'min-w-[10rem]' },
    { key: 'state', header: 'Estado', width: 'min-w-[6rem]' },
    { key: 'actions', header: 'Acções', srOnly: true, width: 'w-[6rem]' }
  ]

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader
        title="Regras de acréscimo"
        description="Regras do mesmo grupo não se somam: aplica-se a de maior prioridade. Grupos diferentes somam-se, até ao tecto do perfil."
        breadcrumbs={[
          { label: 'Preços' },
          { label: 'Perfis de preço', to: routsNameMain.pricing.profiles },
          { label: 'Regras de acréscimo' }
        ]}
        backTo={routsNameMain.pricing.profiles}
        backLabel="Perfis de preço"
        actions={
          <Button
            icon={<Plus size={16} aria-hidden="true" />}
            onClick={() => navigate(routsNameMain.pricing.ruleCreate)}
          >
            Criar regra
          </Button>
        }
      />

      <Panel>
        <DataTable
          caption="Regras de acréscimo"
          columns={columns}
          state={{
            isLoading: loading,
            isError: !!error,
            onRetry: () => void refetch(),
            isEmpty: sorted.length === 0
          }}
          empty={{
            title: 'Ainda não há regras de acréscimo',
            description: 'Sem regras, o preço é só o do perfil.'
          }}
        >
          {sorted.map(rule => (
            <tr key={rule.id} className="transition-colors">
              <td className="px-3 py-3">
                <div className="text-sm font-semibold text-dark dark:text-light">
                  {rule.name}
                </div>
                <div className="text-xs text-gray-500 dark:text-gray-400">
                  Grupo {GROUP_LABELS[rule.stack_group] ?? rule.stack_group} · prioridade {rule.priority}
                </div>
              </td>
              <td className="px-3 py-3">{conditionsSummary(rule) || '—'}</td>
              <td className="px-3 py-3">
                <div className="font-medium text-dark dark:text-light">{effectAmount(rule)}</div>
                <div className="text-xs text-gray-500 dark:text-gray-400">{effectShare(rule)}</div>
              </td>
              <td className="px-3 py-3">{scopeSummary(rule)}</td>
              <td className="px-3 py-3">
                <Badge tone={rule.active ? 'success' : 'warning'}>
                  {rule.active ? 'Activa' : 'Inactiva'}
                </Badge>
              </td>
              <td className="px-3 py-3">
                <div className="flex items-center justify-end gap-1">
                  <Link
                    to={`${routsNameMain.pricing.ruleEditStr}${rule.id}`}
                    aria-label={`Editar ${rule.name}`}
                    className="rounded p-2 text-gray-500 hover:text-primary-300 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200"
                  >
                    <Pencil size={16} aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    aria-label={`Apagar ${rule.name}`}
                    disabled={deleteRule.isPending}
                    onClick={() => void handleDelete(rule)}
                    className="rounded p-2 text-gray-500 hover:text-primary-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200"
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </DataTable>
      </Panel>
    </div>
  )
}
