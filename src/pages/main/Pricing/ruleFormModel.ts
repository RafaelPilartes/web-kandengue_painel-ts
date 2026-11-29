import type { PricingRuleInput } from '@/core/interfaces/IPricingRepository'
import type { RideType, VehicleType } from '@rafaelpilartes/kandengue-shared/enums'
import type {
  PricingRuleInterface,
  TimeWindowInterface
} from '@rafaelpilartes/kandengue-shared/interfaces'
import type { DayOfWeek, SurchargeKind, WeatherCondition } from '@rafaelpilartes/kandengue-shared/types'

// Moved verbatim out of RuleForm.tsx: the form state and the mapping to the
// payload that is saved. A test pins the payload.

export type FormState = {
  id: string
  name: string
  description: string
  regions: string
  ride_types: RideType[]
  vehicle_types: VehicleType[]
  days_of_week: DayOfWeek[]
  time_windows: TimeWindowInterface[]
  weather: WeatherCondition[]
  kind: SurchargeKind
  value: number
  surcharge_driver_share: string
  stack_group: string
  priority: number
  valid_from: string
  valid_until: string
  active: boolean
  note: string
}

export const emptyState: FormState = {
  id: '',
  name: '',
  description: '',
  regions: '',
  ride_types: [],
  vehicle_types: [],
  days_of_week: [],
  time_windows: [],
  weather: [],
  kind: 'percent',
  value: 20,
  surcharge_driver_share: '',
  stack_group: 'weather',
  priority: 0,
  valid_from: '',
  valid_until: '',
  active: true,
  note: ''
}

const toDateInput = (d?: Date) => (d ? d.toISOString().slice(0, 10) : '')

export function ruleToForm(rule: PricingRuleInterface): FormState {
  return {
    id: rule.id,
    name: rule.name,
    description: rule.description ?? '',
    regions: (rule.scope.regions ?? []).join(', '),
    ride_types: rule.scope.ride_types ?? [],
    vehicle_types: rule.scope.vehicle_types ?? [],
    days_of_week: rule.conditions.days_of_week ?? [],
    time_windows: rule.conditions.time_windows ?? [],
    weather: rule.conditions.weather ?? [],
    kind: rule.effect.kind,
    value: rule.effect.value,
    surcharge_driver_share: rule.surcharge_driver_share === null ? '' : String(rule.surcharge_driver_share),
    stack_group: rule.stack_group,
    priority: rule.priority,
    valid_from: toDateInput(rule.valid_from),
    valid_until: toDateInput(rule.valid_until),
    active: rule.active,
    note: ''
  }
}

export function formToInput(form: FormState): PricingRuleInput {
  const regions = form.regions.split(/[\s,;]+/).map(s => s.trim()).filter(Boolean)
  return {
    id: form.id || undefined,
    name: form.name.trim(),
    description: form.description.trim() || undefined,
    scope: {
      regions: regions.length ? regions : undefined,
      ride_types: form.ride_types.length ? form.ride_types : undefined,
      vehicle_types: form.vehicle_types.length ? form.vehicle_types : undefined
    },
    conditions: {
      days_of_week: form.days_of_week.length ? form.days_of_week : undefined,
      time_windows: form.time_windows.length ? form.time_windows : undefined,
      weather: form.weather.length ? form.weather : undefined
    },
    effect: { kind: form.kind, value: Number(form.value) },
    surcharge_driver_share: form.surcharge_driver_share === '' ? null : Number(form.surcharge_driver_share),
    stack_group: form.stack_group.trim(),
    priority: Number(form.priority),
    valid_from: form.valid_from ? new Date(form.valid_from) : undefined,
    valid_until: form.valid_until ? new Date(form.valid_until) : undefined,
    active: form.active,
    note: form.note.trim() || undefined
  }
}

export function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter(v => v !== value) : [...list, value]
}
