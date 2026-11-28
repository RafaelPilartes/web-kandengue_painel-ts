import React, { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Save } from 'lucide-react'
import { routsNameMain } from '@/constants/routsName'
import { PageHeader } from '@/components/ui/page-header'
import { Section } from '@/components/ui/panel'
import { SettingsGroup } from '@/components/ui/settings-group'
import { Button } from '@/components/ui/button'
import { FormField, SelectField, fieldControl, fieldLabel } from '@/components/ui/field'
import { cn } from '@/lib/tailwind-merge'
import { PromotionEntity } from '@/core/entities/Promotion'
import type { PromotionPayload } from '@/core/interfaces/IAdminPromotionRepository'
import type { PromotionType, RidePaymentMethod } from '@rafaelpilartes/kandengue-shared/types'
import { RIDE_TYPES, type RideType } from '@rafaelpilartes/kandengue-shared/enums'
import { RIDE_TYPE_LABELS } from '@rafaelpilartes/kandengue-shared/constants'
import { usePromotionDetailViewModel, usePromotionsActions } from '@/viewModels/PromotionViewModel'
import { showToast } from '@/utils/toasts'
import { EntitySearchSelect } from '@/components/selects/EntitySearchSelect'

/**
 * How a ride is paid for, in a promotion's rules.
 *
 * ⚠️ **`'wallet'` is gone, and it should never have been here.** In the
 * business model **the passenger always pays the driver** — cash or card — and
 * the wallet belongs to the **driver**, for fees and bonuses. A ride's
 * `PaymentMethodType` is only `'cash' | 'card'`, checked against production
 * (of 109 rides, none with `wallet`).
 *
 * The consequence of offering it was a promotion that **never applied**: the
 * validator compares against the ride's method, the passenger only ever sends
 * `'cash'` or `'card'`, and it always came back `INVALID_PAYMENT_METHOD` — a
 * promotion failing silently, with nobody knowing why.
 *
 * This screen was the only consumer of the value, which is why the lib could
 * remove it (3.0.0) in this phase: the breakage does not ride along with an
 * improvement.
 */
const PAYMENT_METHODS: RidePaymentMethod[] = ['cash', 'card']

interface FormState {
  code: string
  type: PromotionType
  value: number
  max_discount: string
  min_ride_value: string
  usage_limit_total: string
  usage_limit_per_user: string
  valid_from: string
  valid_until: string
  active: boolean
  // rules
  new_users_only: boolean
  inactive_days: string
  has_specific_users: boolean
  ride_types: RideType[]
  payment_methods: RidePaymentMethod[]
  origin_cities: string
  destination_cities: string
  cities_match: 'both' | 'any'
  // referral
  referral_enabled: boolean
  referral_owner_user_id: string
  referral_reward_type: 'fixed' | 'percentage'
  referral_reward_value: number
}

const emptyState: FormState = {
  code: '',
  type: 'percentage',
  value: 10,
  max_discount: '',
  min_ride_value: '',
  usage_limit_total: '',
  usage_limit_per_user: '',
  valid_from: new Date().toISOString().slice(0, 10),
  valid_until: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
  active: true,
  new_users_only: false,
  inactive_days: '',
  has_specific_users: false,
  ride_types: [],
  payment_methods: [],
  origin_cities: '',
  destination_cities: '',
  cities_match: 'both',
  referral_enabled: false,
  referral_owner_user_id: '',
  referral_reward_type: 'fixed',
  referral_reward_value: 0
}

function entityToForm(p: PromotionEntity): FormState {
  return {
    code: p.code,
    type: p.type,
    value: p.value,
    max_discount: p.max_discount?.toString() ?? '',
    min_ride_value: p.min_ride_value?.toString() ?? '',
    usage_limit_total: p.usage_limit_total?.toString() ?? '',
    usage_limit_per_user: p.usage_limit_per_user?.toString() ?? '',
    valid_from: p.valid_from.toISOString().slice(0, 10),
    valid_until: p.valid_until.toISOString().slice(0, 10),
    active: p.active,
    new_users_only: !!p.rules.new_users_only,
    inactive_days: p.rules.inactive_days?.toString() ?? '',
    has_specific_users: !!p.rules.has_specific_users,
    ride_types: p.rules.ride_types ?? [],
    payment_methods: p.rules.payment_methods ?? [],
    origin_cities: (p.rules.allowed_cities?.origin ?? []).join(', '),
    destination_cities: (p.rules.allowed_cities?.destination ?? []).join(', '),
    cities_match: p.rules.allowed_cities?.match ?? 'both',
    referral_enabled: !!p.referral?.enabled,
    referral_owner_user_id: p.referral?.owner_user_id ?? '',
    referral_reward_type: p.referral?.reward_type ?? 'fixed',
    referral_reward_value: p.referral?.reward_value ?? 0
  }
}

function parseCsvIds(text: string): string[] {
  return text
    .split(/[\s,;\n]+/)
    .map(s => s.trim())
    .filter(s => s.length > 0)
}

const CHANGED_FIELD_LABELS: Record<string, string> = {
  type: 'tipo',
  value: 'desconto',
  max_discount: 'desconto máximo',
  min_ride_value: 'valor mínimo da corrida',
  usage_limit_total: 'limite total de utilizações',
  usage_limit_per_user: 'limite por utilizador',
  valid_from: 'início da validade',
  valid_until: 'fim da validade',
  active: 'estado',
  rules: 'regras de elegibilidade',
  referral: 'programa de referência'
}

const PAYMENT_METHOD_LABELS: Record<RidePaymentMethod, string> = {
  cash: 'Dinheiro',
  card: 'Cartão'
} as Record<RidePaymentMethod, string>

/** "a, b e c" from the changed field names; unknown names are left out. */
function describeChangedFields(fields: string[]): string {
  const labels = fields
    .map(f => CHANGED_FIELD_LABELS[f])
    .filter((l): l is string => !!l)
  if (labels.length <= 1) return labels.join('')
  return `${labels.slice(0, -1).join(', ')} e ${labels[labels.length - 1]}`
}

export function PromotionFormPage() {
  const navigate = useNavigate()
  const { code: codeParam } = useParams<{ code: string }>()
  const isEdit = !!codeParam

  const { promotion, isLoading } = usePromotionDetailViewModel(codeParam)
  const { createPromotion, updatePromotion, addAllowedUsersBulk } =
    usePromotionsActions()

  const [form, setForm] = useState<FormState>(emptyState)
  // Ids allowed to use the promotion: picked in the select or pasted as a list.
  const [allowedIds, setAllowedIds] = useState<string[]>([])
  const [pasteText, setPasteText] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [dateError, setDateError] = useState<string>()

  useEffect(() => {
    if (isEdit && promotion) {
      setForm(entityToForm(promotion))
    }
  }, [isEdit, promotion])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      const validFrom = new Date(form.valid_from)
      const validUntil = new Date(form.valid_until)
      // A API recusa o mesmo (e mais: percentagem fora de 1–100, tecto num
      // valor fixo, os dois interruptores de elegibilidade juntos). Fica aqui
      // para o erro mais comum não custar uma ida ao servidor.
      // An Invalid Date serialises as null, which the API reads as 1970-01-01.
      if (Number.isNaN(validFrom.getTime()) || Number.isNaN(validUntil.getTime())) {
        setDateError('Indique as duas datas.')
        setSubmitting(false)
        return
      }
      if (validUntil <= validFrom) {
        setDateError('A data de fim deve ser posterior à data de início.')
        setSubmitting(false)
        return
      }
      setDateError(undefined)

      /*
       * Já não leva `used_count_approx`, `reserved_count_approx`,
       * `created_by` nem `created_at`: são do servidor. O `code` só vai na
       * criação — na edição é o id do documento e viaja no caminho.
       */
      const code = form.code.trim().toUpperCase()
      const fields: PromotionPayload = {
        type: form.type,
        value: Number(form.value),
        max_discount: form.max_discount ? Number(form.max_discount) : undefined,
        min_ride_value: form.min_ride_value
          ? Number(form.min_ride_value)
          : undefined,
        usage_limit_total: form.usage_limit_total
          ? Number(form.usage_limit_total)
          : undefined,
        usage_limit_per_user: form.usage_limit_per_user
          ? Number(form.usage_limit_per_user)
          : undefined,
        valid_from: validFrom,
        valid_until: validUntil,
        active: form.active,
        rules: {
          new_users_only: form.new_users_only || undefined,
          inactive_days: form.inactive_days
            ? Number(form.inactive_days)
            : undefined,
          has_specific_users: form.has_specific_users || undefined,
          ride_types: form.ride_types.length ? form.ride_types : undefined,
          payment_methods: form.payment_methods.length
            ? form.payment_methods
            : undefined,
          allowed_cities:
            form.origin_cities || form.destination_cities
              ? {
                  origin: parseCsvIds(form.origin_cities).map(s =>
                    s.toLowerCase()
                  ),
                  destination: parseCsvIds(form.destination_cities).map(s =>
                    s.toLowerCase()
                  ),
                  match: form.cities_match
                }
              : undefined
        },
        referral: form.referral_enabled
          ? {
              enabled: true,
              owner_user_id: form.referral_owner_user_id.trim(),
              reward_type: form.referral_reward_type,
              reward_value: Number(form.referral_reward_value)
            }
          : undefined
      }

      if (isEdit) {
        const result = await updatePromotion.mutateAsync({
          code: codeParam!,
          payload: fields
        })
        // A API diz quando o pedido não muda nada. Dizer "atualizada" a quem
        // abriu e gravou o formulário sem tocar em nada é mentira pequena, e
        // esconde que não há registo de auditoria para esta gravação.
        const changedNames = describeChangedFields(result.changed_fields)
        showToast(
          'success',
          result.changed
            ? `Promoção ${codeParam} actualizada${changedNames ? `: ${changedNames}` : ''}.`
            : 'Nada mudou nesta promoção.'
        )
      } else {
        await createPromotion.mutateAsync({ code, ...fields })
        showToast('success', `Promoção ${code} criada.`)
      }

      // Utilizadores específicos (escolhidos ou colados)
      // A pasted list not yet added with the button still counts.
      const idsToAdd = [...new Set([...allowedIds, ...parseCsvIds(pasteText)])]
      if (form.has_specific_users && idsToAdd.length > 0) {
        const result = await addAllowedUsersBulk.mutateAsync({
          // Na edição o código é o do caminho; na criação é o do formulário.
          code: isEdit ? codeParam! : code,
          userIds: idsToAdd
        })
        // `added` e não o tamanho da lista: repetir a mesma lista não dá
        // acesso a ninguém, e o ecrã não pode dizer que deu.
        showToast(
          'success',
          result.already_present > 0
            ? `${result.added} utilizadores adicionados (${result.already_present} já estavam).`
            : `${result.added} utilizadores adicionados.`
        )
      }

      navigate(routsNameMain.promotions.index)
    } catch (err: any) {
      const reason = err?.message ? `: ${err.message}` : ''
      showToast(
        'error',
        `Não foi possível guardar a promoção${reason}. Tente outra vez.`
      )
    } finally {
      setSubmitting(false)
    }
  }

  const hasEligibilityValues =
    form.new_users_only ||
    !!form.inactive_days ||
    form.ride_types.length > 0 ||
    form.payment_methods.length > 0 ||
    !!form.origin_cities ||
    !!form.destination_cities ||
    form.has_specific_users ||
    allowedIds.length > 0

  const clearDateError = () => setDateError(undefined)

  if (isEdit && isLoading) {
    return (
      <p role="status" className="p-6 text-sm text-gray-500 dark:text-gray-400">
        A carregar a promoção…
      </p>
    )
  }

  return (
    <div className="flex w-full flex-col gap-4 pb-20">
      <PageHeader
        title={isEdit ? `Editar a promoção ${form.code}` : 'Criar promoção'}
        description={
          isEdit
            ? 'Altere o desconto, a validade, os limites e quem pode usar este código.'
            : 'Defina o desconto, a validade, os limites e quem pode usar o código.'
        }
        breadcrumbs={[
          { label: 'Promoções', to: routsNameMain.promotions.index },
          { label: isEdit ? 'Editar' : 'Nova promoção' }
        ]}
        backTo={routsNameMain.promotions.index}
        backLabel="Promoções"
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate(-1)}>
              Cancelar
            </Button>
            <Button
              type="submit"
              form="promotion-form"
              loading={submitting}
              icon={<Save size={16} aria-hidden="true" />}
            >
              {isEdit ? 'Guardar alterações' : 'Criar promoção'}
            </Button>
          </>
        }
      />

      <form
        id="promotion-form"
        onSubmit={handleSubmit}
        className="flex flex-col gap-4"
      >
        <Section
          title="Dados da promoção"
          description="O código, o desconto e o período em que está disponível."
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <FormField
                label="Código"
                required
                type="text"
                value={form.code}
                disabled={isEdit}
                onChange={e =>
                  setForm({ ...form, code: e.target.value.toUpperCase() })
                }
                maxLength={20}
                className="font-mono uppercase tracking-wider"
                placeholder="Ex.: BEMVINDO2024"
                hint={
                  isEdit
                    ? 'O código não pode ser alterado depois de criado.'
                    : 'É o que o passageiro escreve para usar a promoção.'
                }
              />
            </div>

            <SelectField
              label="Tipo de desconto"
              value={form.type}
              onChange={e =>
                setForm({ ...form, type: e.target.value as PromotionType })
              }
              options={[
                { value: 'percentage', label: 'Percentagem' },
                { value: 'fixed', label: 'Valor fixo' },
                { value: 'free_ride', label: 'Corrida grátis' }
              ]}
            />

            <FormField
              label="Valor do desconto"
              type="number"
              unit={form.type === 'percentage' ? '%' : 'Kz'}
              value={form.value}
              onChange={e => setForm({ ...form, value: Number(e.target.value) })}
              disabled={form.type === 'free_ride'}
            />

            <FormField
              label="Desconto máximo"
              type="number"
              unit="Kz"
              value={form.max_discount}
              onChange={e => setForm({ ...form, max_discount: e.target.value })}
              placeholder="Sem limite"
            />

            <FormField
              label="Valor mínimo da corrida"
              type="number"
              unit="Kz"
              value={form.min_ride_value}
              onChange={e =>
                setForm({ ...form, min_ride_value: e.target.value })
              }
              placeholder="Nenhum"
            />

            <FormField
              label="Data de início"
              type="date"
              required
              value={form.valid_from}
              onChange={e => {
                clearDateError()
                setForm({ ...form, valid_from: e.target.value })
              }}
            />
            <FormField
              label="Data de fim"
              type="date"
              required
              value={form.valid_until}
              error={dateError}
              onChange={e => {
                clearDateError()
                setForm({ ...form, valid_until: e.target.value })
              }}
            />
          </div>

          <ToggleRow
            label="Promoção activa"
            description="Desligada, o código não pode ser usado, mesmo dentro do período de validade."
            checked={form.active}
            onChange={v => setForm({ ...form, active: v })}
          />
        </Section>

        <SettingsGroup
          title="Limites de utilização"
          description="Quantas vezes o código pode ser usado. Deixe em branco para não limitar."
          advanced={{
            defaultOpen: hasEligibilityValues,
            children: (
              <>
                <div className="flex flex-col gap-4">
                  <div>
                    <h3 className="text-base font-semibold text-dark dark:text-light">
                      Regras de elegibilidade
                    </h3>
                    <p className="text-sm text-gray-600 dark:text-gray-300">
                      Condições para um passageiro poder usar a promoção.
                    </p>
                  </div>

                  <ToggleRow
                    label="Apenas novos utilizadores"
                    description="Exclusivo para utilizadores sem corridas concluídas."
                    checked={form.new_users_only}
                    onChange={v => setForm({ ...form, new_users_only: v })}
                  />

                  <FormField
                    label="Mínimo de inactividade"
                    type="number"
                    unit="dias"
                    value={form.inactive_days}
                    onChange={e =>
                      setForm({ ...form, inactive_days: e.target.value })
                    }
                    placeholder="Ex.: 30"
                    hint="Só pode usar quem não faz corridas há, pelo menos, este tempo."
                  />

                  <ChoiceChips
                    label="Tipos de corrida permitidos"
                    hint="Sem nenhum escolhido, vale para todos."
                    options={RIDE_TYPES.map(t => ({
                      value: t,
                      label: RIDE_TYPE_LABELS[t]
                    }))}
                    selected={form.ride_types}
                    onToggle={t =>
                      setForm({
                        ...form,
                        ride_types: form.ride_types.includes(t)
                          ? form.ride_types.filter(x => x !== t)
                          : [...form.ride_types, t]
                      })
                    }
                  />

                  <ChoiceChips
                    label="Métodos de pagamento permitidos"
                    hint="Sem nenhum escolhido, vale para todos."
                    options={PAYMENT_METHODS.map(m => ({
                      value: m,
                      label: PAYMENT_METHOD_LABELS[m]
                    }))}
                    selected={form.payment_methods}
                    onToggle={m =>
                      setForm({
                        ...form,
                        payment_methods: form.payment_methods.includes(m)
                          ? form.payment_methods.filter(x => x !== m)
                          : [...form.payment_methods, m]
                      })
                    }
                  />

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <FormField
                      label="Cidades de origem"
                      type="text"
                      value={form.origin_cities}
                      onChange={e =>
                        setForm({ ...form, origin_cities: e.target.value })
                      }
                      placeholder="Ex.: luanda, viana, talatona"
                      hint="Separe as cidades por vírgulas."
                    />
                    <FormField
                      label="Cidades de destino"
                      type="text"
                      value={form.destination_cities}
                      onChange={e =>
                        setForm({ ...form, destination_cities: e.target.value })
                      }
                      placeholder="Ex.: luanda, kilamba"
                      hint="Separe as cidades por vírgulas."
                    />
                  </div>

                  <SelectField
                    label="Correspondência de cidades"
                    value={form.cities_match}
                    onChange={e =>
                      setForm({
                        ...form,
                        cities_match: e.target.value as 'both' | 'any'
                      })
                    }
                    options={[
                      { value: 'both', label: 'Origem e destino' },
                      { value: 'any', label: 'Origem ou destino' }
                    ]}
                  />
                </div>

                <div className="flex flex-col gap-4 border-t border-gray-200 pt-4 dark:border-gray-700">
                  <div>
                    <h3 className="text-base font-semibold text-dark dark:text-light">
                      Público-alvo específico
                    </h3>
                    <p className="text-sm text-gray-600 dark:text-gray-300">
                      Restringir a promoção a uma lista de utilizadores.
                    </p>
                  </div>

                  <ToggleRow
                    label="Limitar a utilizadores escolhidos"
                    checked={form.has_specific_users}
                    onChange={v => setForm({ ...form, has_specific_users: v })}
                  />

                  {form.has_specific_users && (
                    <div className="flex flex-col gap-3">
                      <EntitySearchSelect
                        id="allowed-users"
                        label="Utilizadores permitidos"
                        isMulti
                        entity={['users', 'drivers']}
                        value={allowedIds}
                        onChange={ids => setAllowedIds(ids)}
                      />
                      {allowedIds.length > 0 && (
                        <p className="text-xs font-medium text-primary-300 dark:text-primary-100">
                          {allowedIds.length === 1
                            ? '1 utilizador escolhido.'
                            : `${allowedIds.length} utilizadores escolhidos.`}
                        </p>
                      )}

                      <details>
                        <summary className="cursor-pointer text-sm font-medium text-gray-700 dark:text-gray-200">
                          Colar uma lista de códigos de utilizador
                        </summary>
                        <div className="mt-3 flex flex-col gap-2">
                          <textarea
                            value={pasteText}
                            onChange={e => setPasteText(e.target.value)}
                            rows={4}
                            aria-label="Lista de códigos de utilizador"
                            className={cn(
                              fieldControl,
                              'min-h-[6rem] resize-y font-mono'
                            )}
                            placeholder="Separe os códigos por vírgulas ou linhas"
                          />
                          <Button
                            variant="secondary"
                            size="sm"
                            className="self-start"
                            disabled={!pasteText.trim()}
                            onClick={() => {
                              setAllowedIds(prev => [
                                ...new Set([...prev, ...parseCsvIds(pasteText)])
                              ])
                              setPasteText('')
                            }}
                          >
                            Adicionar à lista
                          </Button>
                        </div>
                      </details>
                    </div>
                  )}
                </div>
              </>
            )
          }}
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <FormField
              label="Limite total de utilizações"
              type="number"
              unit="utilizações"
              value={form.usage_limit_total}
              onChange={e =>
                setForm({ ...form, usage_limit_total: e.target.value })
              }
              placeholder="Ilimitado"
            />
            <FormField
              label="Limite por utilizador"
              type="number"
              unit="utilizações"
              value={form.usage_limit_per_user}
              onChange={e =>
                setForm({ ...form, usage_limit_per_user: e.target.value })
              }
              placeholder="Ilimitado"
            />
          </div>
        </SettingsGroup>

        <Section
          title="Programa de referência"
          description="Recompensa para quem indica o código a outros utilizadores."
        >
          <ToggleRow
            label="Activar programa de referência"
            checked={form.referral_enabled}
            onChange={v => setForm({ ...form, referral_enabled: v })}
          />

          {form.referral_enabled && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <EntitySearchSelect
                  id="referral-owner"
                  label="Dono da referência"
                  entity={['users', 'drivers']}
                  value={form.referral_owner_user_id || null}
                  onChange={ids =>
                    setForm({
                      ...form,
                      referral_owner_user_id: ids[0] ?? ''
                    })
                  }
                />
              </div>

              <SelectField
                label="Tipo de recompensa"
                value={form.referral_reward_type}
                onChange={e =>
                  setForm({
                    ...form,
                    referral_reward_type: e.target.value as
                      | 'fixed'
                      | 'percentage'
                  })
                }
                options={[
                  { value: 'fixed', label: 'Valor fixo' },
                  { value: 'percentage', label: 'Percentagem do valor líquido' }
                ]}
              />

              <FormField
                label="Valor da recompensa"
                type="number"
                unit={form.referral_reward_type === 'fixed' ? 'Kz' : '%'}
                value={form.referral_reward_value}
                onChange={e =>
                  setForm({
                    ...form,
                    referral_reward_value: Number(e.target.value)
                  })
                }
              />
            </div>
          )}
        </Section>
      </form>
    </div>
  )
}

function ToggleRow({
  label,
  description,
  checked,
  onChange
}: {
  label: string
  description?: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-gray-200 px-4 py-3 dark:border-gray-700">
      <div>
        <p className="text-sm font-medium text-dark dark:text-light">{label}</p>
        {description && (
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {description}
          </p>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-baseBgDark',
          checked ? 'bg-primary-200' : 'bg-gray-300 dark:bg-gray-600'
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transition duration-200',
            checked ? 'translate-x-5' : 'translate-x-0'
          )}
        />
      </button>
    </div>
  )
}

function ChoiceChips<T extends string>({
  label,
  hint,
  options,
  selected,
  onToggle
}: {
  label: string
  hint?: string
  options: { value: T; label: string }[]
  selected: T[]
  onToggle: (value: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-1.5">
      <span className={fieldLabel}>{label}</span>
      <div className="flex flex-wrap gap-2">
        {options.map(o => {
          const checked = selected.includes(o.value)
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={checked}
              onClick={() => onToggle(o.value)}
              className={cn(
                'rounded-lg border px-4 py-2 text-sm font-medium transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200',
                checked
                  ? 'border-primary-200 bg-primary-50 text-primary-600 dark:border-primary-200/60 dark:bg-primary-900/40 dark:text-primary-100'
                  : 'border-gray-300 bg-light text-gray-700 hover:bg-gray-100 dark:border-gray-600 dark:bg-dark dark:text-gray-200 dark:hover:bg-gray-700'
              )}
            >
              {o.label}
            </button>
          )
        })}
      </div>
      {hint && (
        <p className="text-xs text-gray-500 dark:text-gray-400">{hint}</p>
      )}
    </div>
  )
}
