import { Pencil, Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { AppModal } from '@/components/modal/AppModal'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { routsNameMain } from '@/constants/routsName'
import { formatKwanza } from '@/utils/number'
import {
  RIDE_TYPE_LABELS,
  VEHICLE_TYPE_LABELS
} from '@rafaelpilartes/kandengue-shared/constants'
import type { PricingRuleInterface } from '@rafaelpilartes/kandengue-shared/interfaces'
import { WEATHER_LABELS, DAY_LABELS } from './ruleLabels'

export function scopeSummary(rule: PricingRuleInterface): string {
  const parts: string[] = []
  if (rule.scope.regions?.length) parts.push(rule.scope.regions.join(', '))
  if (rule.scope.ride_types?.length)
    parts.push(rule.scope.ride_types.map(t => RIDE_TYPE_LABELS[t]).join(', '))
  if (rule.scope.vehicle_types?.length)
    parts.push(rule.scope.vehicle_types.map(v => VEHICLE_TYPE_LABELS[v]).join(', '))
  return parts.length ? parts.join(' · ') : 'Tudo'
}

export function conditionsSummary(rule: PricingRuleInterface): string {
  const parts: string[] = []
  if (rule.conditions.weather?.length)
    parts.push(rule.conditions.weather.map(w => WEATHER_LABELS[w]).join('/'))
  if (rule.conditions.days_of_week?.length)
    parts.push(rule.conditions.days_of_week.map(d => DAY_LABELS[d]).join(', '))
  if (rule.conditions.time_windows?.length)
    parts.push(rule.conditions.time_windows.map(w => `${w.start_time}–${w.end_time}`).join(', '))
  return parts.join(' · ')
}

export function effectAmount(rule: PricingRuleInterface): string {
  return rule.effect.kind === 'percent'
    ? `+${rule.effect.value} % de partida + km`
    : `+${formatKwanza(rule.effect.value)}`
}

export function effectShare(rule: PricingRuleInterface): string {
  return rule.surcharge_driver_share === null
    ? 'Repartição normal do perfil'
    : `${rule.surcharge_driver_share} % ao motorista`
}

/** The stack group in words; a group nobody named shows as written. */
const GROUP_LABELS: Record<string, string> = {
  weather: 'Clima',
  peak: 'Hora de ponta'
}

export const groupLabel = (group: string) => GROUP_LABELS[group] ?? group

const dateLabel = (d?: Date) =>
  d
    ? d.toLocaleDateString('pt-AO', { day: '2-digit', month: 'short', year: 'numeric' })
    : '—'

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-b border-gray-200 py-3 last:border-b-0 dark:border-gray-700">
      <dt className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
        {label}
      </dt>
      <dd className="text-sm text-dark dark:text-light">{children}</dd>
    </div>
  )
}

/**
 * Read-only detail of one surcharge rule. "Editar" opens the existing form;
 * "Apagar" is the page's own confirmed delete, passed in.
 */
export function RuleDetailDrawer({
  rule,
  deleting,
  onDelete,
  onClose
}: {
  rule: PricingRuleInterface
  deleting: boolean
  onDelete: (rule: PricingRuleInterface) => void
  onClose: () => void
}) {
  const navigate = useNavigate()

  return (
    <AppModal
      isOpen
      onClose={onClose}
      variant="drawer"
      size="md"
      title={rule.name}
      description={`Grupo ${groupLabel(rule.stack_group)} · prioridade ${rule.priority}`}
      footer={
        <>
          <Button
            variant="danger"
            icon={<Trash2 size={16} aria-hidden="true" />}
            loading={deleting}
            onClick={() => onDelete(rule)}
          >
            Apagar regra
          </Button>
          <Button
            icon={<Pencil size={16} aria-hidden="true" />}
            onClick={() => navigate(`${routsNameMain.pricing.ruleEditStr}${rule.id}`)}
          >
            Editar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <div>
          <Badge tone={rule.active ? 'success' : 'warning'}>
            {rule.active ? 'Activa' : 'Inactiva'}
          </Badge>
        </div>
        <dl className="flex flex-col">
          {rule.description && <Row label="Descrição">{rule.description}</Row>}
          <Row label="Quando">{conditionsSummary(rule) || '—'}</Row>
          <Row label="Quanto soma">
            <div className="font-medium">{effectAmount(rule)}</div>
            <div className="text-xs text-gray-500 dark:text-gray-400">{effectShare(rule)}</div>
          </Row>
          <Row label="Onde">{scopeSummary(rule)}</Row>
          <Row label="Válida de">{dateLabel(rule.valid_from)}</Row>
          <Row label="Válida até">{dateLabel(rule.valid_until)}</Row>
          <Row label="Versão">v{rule.version}</Row>
        </dl>
      </div>
    </AppModal>
  )
}
