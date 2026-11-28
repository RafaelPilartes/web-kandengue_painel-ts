import React, { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Plus, Trash2 } from 'lucide-react'
import { Spinner } from 'phosphor-react'
import { Button } from '@/components/ui/button'
import { FormField, SelectField } from '@/components/ui/field'
import { PageHeader } from '@/components/ui/page-header'
import { Panel } from '@/components/ui/panel'
import { SettingsGroup } from '@/components/ui/settings-group'
import { routsNameMain } from '@/constants/routsName'
import { usePricingRulesViewModel } from '@/viewModels/PricingViewModel'
import type { PricingRuleInput } from '@/core/interfaces/IPricingRepository'
import { showToast } from '@/utils/toasts'
import {
  RIDE_TYPE_LABELS,
  VEHICLE_TYPE_LABELS
} from '@rafaelpilartes/kandengue-shared/constants'
import {
  RIDE_TYPES,
  VEHICLE_TYPES,
  type RideType,
  type VehicleType
} from '@rafaelpilartes/kandengue-shared/enums'
import { validatePricingRule } from '@rafaelpilartes/kandengue-shared/functions'
import type {
  PricingRuleInterface,
  TimeWindowInterface
} from '@rafaelpilartes/kandengue-shared/interfaces'
import type { DayOfWeek, SurchargeKind, WeatherCondition } from '@rafaelpilartes/kandengue-shared/types'
import { ALL_DAYS, ALL_WEATHER, DAY_LABELS, WEATHER_LABELS } from './ruleLabels'

// Uma regra sem condições é recusada pela lib: um acréscimo permanente é
// preço base e pertence ao perfil. O filtro de veículo é opcional — vazio
// aplica-se a motas e carros.

type FormState = {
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

const emptyState: FormState = {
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

function ruleToForm(rule: PricingRuleInterface): FormState {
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

function formToInput(form: FormState): PricingRuleInput {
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

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter(v => v !== value) : [...list, value]
}

function Chips<T extends string | number>({
  options,
  selected,
  label,
  onToggle
}: {
  options: readonly T[]
  selected: T[]
  label: (value: T) => string
  onToggle: (value: T) => void
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(option => {
        const checked = selected.includes(option)
        return (
          <button
            key={String(option)}
            type="button"
            aria-pressed={checked}
            onClick={() => onToggle(option)}
            className={`h-8 rounded-lg border px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200 ${
              checked
                ? 'border-primary-200 bg-primary-200 font-medium text-white'
                : 'border-gray-300 bg-light text-gray-700 hover:bg-gray-100 dark:border-gray-600 dark:bg-dark dark:text-gray-200 dark:hover:bg-gray-700'
            }`}
          >
            {label(option)}
          </button>
        )
      })}
    </div>
  )
}

/** A label, a hint and a group of controls that are not a single input. */
function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-gray-700 dark:text-gray-200">{label}</span>
      {children}
      {hint && <span className="text-xs text-gray-500 dark:text-gray-400">{hint}</span>}
    </div>
  )
}

/** The lib's messages name fields as the code does; the admin reads them in words. */
const ERROR_WORDS: [string, string][] = [
  ['surcharge_driver_share', 'a parte do motorista no acréscimo'],
  ['stack_group', 'grupo'],
  ['valid_from', 'a data "Válida desde"'],
  ['valid_until', 'a data "Válida até"']
]
const readableError = (message: string) =>
  ERROR_WORDS.reduce((text, [code, words]) => text.split(code).join(words), message)

export function PricingRuleFormPage() {
  const navigate = useNavigate()
  const { ruleId } = useParams<{ ruleId: string }>()
  const isEdit = !!ruleId

  const { rules, loading, saveRule } = usePricingRulesViewModel()
  const [form, setForm] = useState<FormState>(emptyState)
  const [submitting, setSubmitting] = useState(false)

  const existing = useMemo(
    () => (isEdit ? rules.find(r => r.id === ruleId) ?? null : null),
    [isEdit, rules, ruleId]
  )
  useEffect(() => {
    if (existing) setForm(ruleToForm(existing))
  }, [existing])

  const errors = useMemo(() => {
    const { note, id, ...fields } = formToInput(form)
    void note // a nota é da auditoria, não da regra
    return validatePricingRule({ ...fields, id: id ?? 'nova', version: 0 })
  }, [form])

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm(prev => ({ ...prev, [key]: value }))

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    // `noValidate` hides the browser's bubbles, not its number rules.
    if (!e.currentTarget.checkValidity()) {
      e.currentTarget.reportValidity()
      return
    }
    if (errors.length > 0) {
      showToast('error', 'A regra tem erros. Corrija-os antes de gravar.')
      return
    }
    setSubmitting(true)
    try {
      const saved = await saveRule.mutateAsync(formToInput(form))
      showToast('success', `Regra "${saved.name}" gravada (v${saved.version})`)
      navigate(routsNameMain.pricing.rules)
    } catch (err) {
      showToast('error', (err as Error).message || 'Não foi possível gravar a regra')
    } finally {
      setSubmitting(false)
    }
  }

  if (isEdit && loading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner size={28} className="animate-spin text-primary-200" />
      </div>
    )
  }
  if (isEdit && !loading && !existing) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-gray-600 dark:text-gray-300">Regra não encontrada.</p>
        <Link to={routsNameMain.pricing.rules} className="text-primary-300 hover:underline dark:text-primary-100">
          Voltar às regras
        </Link>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="flex w-full flex-col gap-6" noValidate>
      <PageHeader
        title={isEdit ? `Editar "${existing?.name}"` : 'Nova regra de acréscimo'}
        description="Soma um acréscimo ao preço quando as condições se verificam."
        breadcrumbs={[
          { label: 'Preços' },
          { label: 'Regras de acréscimo', to: routsNameMain.pricing.rules },
          { label: isEdit ? 'Editar' : 'Nova' }
        ]}
        backTo={routsNameMain.pricing.rules}
        backLabel="Regras de acréscimo"
        actions={
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-dark dark:text-light">
            <input
              type="checkbox"
              checked={form.active}
              onChange={e => update('active', e.target.checked)}
              className="h-4 w-4 accent-primary-200"
            />
            {form.active ? 'Activa' : 'Inactiva'}
          </label>
        }
      />

      <Panel title="A regra">
        <div className="max-w-xl">
          <FormField
            label="Nome"
            value={form.name}
            onChange={e => update('name', e.target.value)}
            maxLength={80}
            hint="Como a regra aparece na lista e nas cotações."
            required
          />
        </div>
      </Panel>

      <Panel
        title="Quando se aplica"
        description="Pelo menos uma condição. As que ficam vazias não restringem."
      >
        <Field label="Clima">
          <Chips options={ALL_WEATHER} selected={form.weather} label={w => WEATHER_LABELS[w]} onToggle={w => update('weather', toggle(form.weather, w))} />
        </Field>
        <Field label="Dias da semana">
          <Chips options={ALL_DAYS} selected={form.days_of_week} label={d => DAY_LABELS[d]} onToggle={d => update('days_of_week', toggle(form.days_of_week, d).sort((a, b) => a - b))} />
        </Field>
        <Field label="Janelas horárias" hint="O fim não conta; pode passar a meia-noite.">
          <div className="flex flex-col gap-2">
            {form.time_windows.map((w, i) => (
              <div key={`${i}-${w.start_time}`} className="flex items-end gap-2">
                <div className="w-36">
                  <FormField
                    label="Das"
                    type="time"
                    value={w.start_time}
                    onChange={e => update('time_windows', form.time_windows.map((x, j) => (j === i ? { ...x, start_time: e.target.value } : x)))}
                  />
                </div>
                <div className="w-36">
                  <FormField
                    label="Às"
                    type="time"
                    value={w.end_time}
                    onChange={e => update('time_windows', form.time_windows.map((x, j) => (j === i ? { ...x, end_time: e.target.value } : x)))}
                  />
                </div>
                <Button
                  variant="ghost"
                  aria-label="Remover janela"
                  icon={<Trash2 size={16} aria-hidden="true" />}
                  onClick={() => update('time_windows', form.time_windows.filter((_, j) => j !== i))}
                />
              </div>
            ))}
            <Button
              variant="secondary"
              size="sm"
              className="self-start"
              icon={<Plus size={14} aria-hidden="true" />}
              onClick={() => update('time_windows', [...form.time_windows, { start_time: '17:00', end_time: '19:30' }])}
            >
              Acrescentar janela
            </Button>
          </div>
        </Field>
      </Panel>

      <Panel title="Quanto soma">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <SelectField
            label="Tipo de acréscimo"
            value={form.kind}
            onChange={e => update('kind', e.target.value as SurchargeKind)}
            options={[
              { value: 'percent', label: 'Percentagem de partida + km' },
              { value: 'fixed', label: 'Valor fixo em kwanzas' }
            ]}
          />
          <FormField
            label={form.kind === 'percent' ? 'Percentagem' : 'Valor'}
            unit={form.kind === 'percent' ? '% de partida + km' : 'Kz'}
            type="number"
            min={0}
            step="0.1"
            hint="Nunca negativo — os descontos são promoções."
            value={form.value}
            onChange={e => update('value', Number(e.target.value))}
          />
        </div>
      </Panel>

      <Panel title="Onde" description="Vazio quer dizer todos.">
        <FormField
          label="Províncias"
          hint="Códigos separados por vírgula, por exemplo AO-LUA, AO-BGU."
          value={form.regions}
          onChange={e => update('regions', e.target.value)}
        />
        <Field label="Tipos de corrida">
          <Chips options={RIDE_TYPES} selected={form.ride_types} label={t => RIDE_TYPE_LABELS[t]} onToggle={t => update('ride_types', toggle(form.ride_types, t))} />
        </Field>
        <Field label="Veículos" hint="Sem escolha, aplica-se a motas e carros; uma regra só para motas escolhe Mota.">
          <Chips options={VEHICLE_TYPES} selected={form.vehicle_types} label={v => VEHICLE_TYPE_LABELS[v]} onToggle={v => update('vehicle_types', toggle(form.vehicle_types, v))} />
        </Field>
      </Panel>

      <SettingsGroup
        title="Avançado"
        description="Grupo, prioridade, parte do motorista, validade e descrição. Raramente se mudam."
        advanced={{
          label: 'Mostrar as definições avançadas',
          children: (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <FormField
                label="Grupo"
                value={form.stack_group}
                onChange={e => update('stack_group', e.target.value)}
                maxLength={40}
                hint="Regras do mesmo grupo não se somam (por exemplo weather, peak)."
                required
              />
              <FormField
                label="Prioridade"
                type="number"
                value={form.priority}
                onChange={e => update('priority', Number(e.target.value))}
                hint="No mesmo grupo ganha a maior."
              />
              <FormField
                label="Parte do motorista no acréscimo"
                unit="%"
                type="number"
                min={0}
                max={100}
                placeholder="normal"
                value={form.surcharge_driver_share}
                onChange={e => update('surcharge_driver_share', e.target.value)}
                hint="Vazio = repartição normal do perfil."
              />
              <div />
              <FormField
                label="Válida desde"
                type="date"
                value={form.valid_from}
                onChange={e => update('valid_from', e.target.value)}
                hint="Opcional."
              />
              <FormField
                label="Válida até"
                type="date"
                value={form.valid_until}
                onChange={e => update('valid_until', e.target.value)}
                hint="Opcional. Até, sem incluir esse dia."
              />
              <div className="md:col-span-2">
                <FormField
                  label="Descrição"
                  value={form.description}
                  onChange={e => update('description', e.target.value)}
                  maxLength={300}
                />
              </div>
            </div>
          )
        }}
      >
        <p className="text-sm text-gray-600 dark:text-gray-300">
          Grupo {form.stack_group || '—'} · prioridade {form.priority}
          {form.surcharge_driver_share !== '' && ` · ${form.surcharge_driver_share} % ao motorista`}
        </p>
      </SettingsGroup>

      {errors.length > 0 && (
        <div role="alert" className="rounded-md bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-900/20 dark:text-amber-200">
          <p className="mb-1 font-semibold">Corrija antes de gravar:</p>
          <ul className="list-disc pl-5">
            {errors.map(e => (
              <li key={e}>{readableError(e)}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-col gap-3 rounded-md bg-light p-4 dark:bg-dark md:flex-row md:items-end md:justify-between">
        <div className="w-full md:max-w-md">
          <FormField
            label="Nota para o registo (opcional)"
            value={form.note}
            onChange={e => update('note', e.target.value)}
            maxLength={300}
            hint="Fica no histórico de preços com o seu nome."
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={routsNameMain.pricing.rules}
            className="inline-flex h-10 items-center rounded-lg border border-gray-300 px-4 text-sm font-medium text-gray-800 hover:bg-gray-100 dark:border-gray-600 dark:text-gray-100 dark:hover:bg-gray-700"
          >
            Cancelar
          </Link>
          <Button type="submit" loading={submitting} disabled={errors.length > 0}>
            Gravar regra
          </Button>
        </div>
      </div>
    </form>
  )
}
