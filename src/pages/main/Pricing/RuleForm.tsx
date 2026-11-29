import React, { useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Plus, Trash2 } from 'lucide-react'
import { Spinner } from 'phosphor-react'
import { Button } from '@/components/ui/button'
import { FormField, SelectField } from '@/components/ui/field'
import { PageHeader } from '@/components/ui/page-header'
import { Panel } from '@/components/ui/panel'
import { DetailTabs } from '@/components/ui/tabs'
import { routsNameMain } from '@/constants/routsName'
import { usePricingRulesViewModel } from '@/viewModels/PricingViewModel'
import { showToast } from '@/utils/toasts'
import { RIDE_TYPE_LABELS, VEHICLE_TYPE_LABELS } from '@rafaelpilartes/kandengue-shared/constants'
import { RIDE_TYPES, VEHICLE_TYPES } from '@rafaelpilartes/kandengue-shared/enums'
import { validatePricingRule } from '@rafaelpilartes/kandengue-shared/functions'
import type { SurchargeKind } from '@rafaelpilartes/kandengue-shared/types'
import { ALL_DAYS, ALL_WEATHER, DAY_LABELS, WEATHER_LABELS } from './ruleLabels'
import { emptyState, formToInput, ruleToForm, toggle, type FormState } from './ruleFormModel'

// Uma regra sem condições é recusada pela lib: um acréscimo permanente é
// preço base e pertence ao perfil. O filtro de veículo é opcional — vazio
// aplica-se a motas e carros.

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
function Field({
  label,
  hint,
  children
}: {
  label: string
  hint?: string
  children: React.ReactNode
}) {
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

/** Which tab of the form a message of the lib is about; none = a field that is always visible. */
function tabOfError(message: string): TabId | null {
  if (/stack_group|surcharge_driver_share|valid_from|valid_until/.test(message)) return 'advanced'
  if (/Tipo de corrida|Tipo de veículo/.test(message)) return 'where'
  if (/condições|Janela|Dia inválido/.test(message)) return 'when'
  return null
}

type TabId = 'when' | 'where' | 'advanced'

/** The tabs holding a field the browser considers invalid (required, min, max). */
function nativeInvalidTabs(form: HTMLFormElement): TabId[] {
  const found = new Set<TabId>()
  form.querySelectorAll(':invalid').forEach(el => {
    const tab = el.closest('[data-tab]')?.getAttribute('data-tab')
    if (tab) found.add(tab as TabId)
  })
  return [...found]
}

export function PricingRuleFormPage() {
  const navigate = useNavigate()
  const { ruleId } = useParams<{ ruleId: string }>()
  const isEdit = !!ruleId

  const { rules, loading, saveRule } = usePricingRulesViewModel()
  const [form, setForm] = useState<FormState>(emptyState)
  const [submitting, setSubmitting] = useState(false)
  const [tab, setTab] = useState<TabId>('when')
  const [nativeTabs, setNativeTabs] = useState<TabId[]>([])
  const formRef = useRef<HTMLFormElement>(null)
  const attempted = useRef(false)

  const existing = useMemo(
    () => (isEdit ? (rules.find(r => r.id === ruleId) ?? null) : null),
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

  const tabAlerts = useMemo(() => {
    const set = new Set<TabId>(nativeTabs)
    errors.forEach(message => {
      const id = tabOfError(message)
      if (id) set.add(id)
    })
    return set
  }, [errors, nativeTabs])

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm(prev => ({ ...prev, [key]: value }))

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    // `noValidate` hides the browser's bubbles, not its number rules.
    const formEl = e.currentTarget
    attempted.current = true
    if (!formEl.checkValidity()) {
      const tabs = nativeInvalidTabs(formEl)
      setNativeTabs(tabs)
      // The browser cannot show its bubble on a field inside a hidden panel:
      // open the tab first, then ask for the bubble.
      const first = formEl
        .querySelector(':invalid')
        ?.closest('[data-tab]')
        ?.getAttribute('data-tab')
      if (first) flushSync(() => setTab(first as TabId))
      formEl.reportValidity()
      return
    }
    if (errors.length > 0) {
      const firstTab = errors.map(tabOfError).find(Boolean)
      if (firstTab) setTab(firstTab)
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
        <Link
          to={routsNameMain.pricing.rules}
          className="text-primary-300 hover:underline dark:text-primary-100"
        >
          Voltar às regras
        </Link>
      </div>
    )
  }

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      onInput={() =>
        attempted.current && formRef.current && setNativeTabs(nativeInvalidTabs(formRef.current))
      }
      className="flex w-full flex-col gap-6"
      noValidate
    >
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

      <Panel title="A regra" description="Dá-lhe um nome e diz quanto soma ao preço.">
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

      <DetailTabs
        defaultValue="when"
        value={tab}
        onValueChange={v => setTab(v as TabId)}
        keepMounted
        tabs={[
          {
            value: 'when',
            label: 'Quando se aplica',
            alert: tabAlerts.has('when'),
            content: (
              <Panel description="Pelo menos uma condição. As que ficam vazias não restringem.">
                <Field label="Clima">
                  <Chips
                    options={ALL_WEATHER}
                    selected={form.weather}
                    label={w => WEATHER_LABELS[w]}
                    onToggle={w => update('weather', toggle(form.weather, w))}
                  />
                </Field>
                <Field label="Dias da semana">
                  <Chips
                    options={ALL_DAYS}
                    selected={form.days_of_week}
                    label={d => DAY_LABELS[d]}
                    onToggle={d =>
                      update(
                        'days_of_week',
                        toggle(form.days_of_week, d).sort((a, b) => a - b)
                      )
                    }
                  />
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
                            onChange={e =>
                              update(
                                'time_windows',
                                form.time_windows.map((x, j) =>
                                  j === i ? { ...x, start_time: e.target.value } : x
                                )
                              )
                            }
                          />
                        </div>
                        <div className="w-36">
                          <FormField
                            label="Às"
                            type="time"
                            value={w.end_time}
                            onChange={e =>
                              update(
                                'time_windows',
                                form.time_windows.map((x, j) =>
                                  j === i ? { ...x, end_time: e.target.value } : x
                                )
                              )
                            }
                          />
                        </div>
                        <Button
                          variant="ghost"
                          aria-label="Remover janela"
                          icon={<Trash2 size={16} aria-hidden="true" />}
                          onClick={() =>
                            update(
                              'time_windows',
                              form.time_windows.filter((_, j) => j !== i)
                            )
                          }
                        />
                      </div>
                    ))}
                    <Button
                      variant="secondary"
                      size="sm"
                      className="self-start"
                      icon={<Plus size={14} aria-hidden="true" />}
                      onClick={() =>
                        update('time_windows', [
                          ...form.time_windows,
                          { start_time: '17:00', end_time: '19:30' }
                        ])
                      }
                    >
                      Adicionar janela
                    </Button>
                  </div>
                </Field>
              </Panel>
            )
          },
          {
            value: 'where',
            label: 'Onde',
            alert: tabAlerts.has('where'),
            content: (
              <Panel description="Vazio quer dizer todos.">
                <FormField
                  label="Províncias"
                  hint="Códigos separados por vírgula, por exemplo AO-LUA, AO-BGU."
                  value={form.regions}
                  onChange={e => update('regions', e.target.value)}
                />
                <Field label="Tipos de corrida">
                  <Chips
                    options={RIDE_TYPES}
                    selected={form.ride_types}
                    label={t => RIDE_TYPE_LABELS[t]}
                    onToggle={t => update('ride_types', toggle(form.ride_types, t))}
                  />
                </Field>
                <Field
                  label="Veículos"
                  hint="Sem escolha, aplica-se a motas e carros; uma regra só para motas escolhe Mota."
                >
                  <Chips
                    options={VEHICLE_TYPES}
                    selected={form.vehicle_types}
                    label={v => VEHICLE_TYPE_LABELS[v]}
                    onToggle={v => update('vehicle_types', toggle(form.vehicle_types, v))}
                  />
                </Field>
              </Panel>
            )
          },
          {
            value: 'advanced',
            label: 'Avançado',
            alert: tabAlerts.has('advanced'),
            content: (
              <Panel description="Grupo, prioridade, parte do motorista, validade e descrição. Raramente se mudam.">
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
              </Panel>
            )
          }
        ]}
      />

      {errors.length > 0 && (
        <div
          role="alert"
          className="rounded-md bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-900/20 dark:text-amber-200"
        >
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
