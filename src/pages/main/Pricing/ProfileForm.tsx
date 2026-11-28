import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { AlertTriangle, Plus, Trash2 } from 'lucide-react'
import { Spinner } from 'phosphor-react'
import { ConfirmModal, type ConfirmResult } from '@/components/modal/ConfirmModal'
import { CopyField } from '@/components/CopyField'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { FormField, SelectField } from '@/components/ui/field'
import { FarePreview } from '@/components/ui/fare-preview'
import { PageHeader } from '@/components/ui/page-header'
import { Panel } from '@/components/ui/panel'
import { SettingsGroup } from '@/components/ui/settings-group'
import { routsNameMain } from '@/constants/routsName'
import {
  useAdminRegionsViewModel,
  usePricingProfilesViewModel
} from '@/viewModels/PricingViewModel'
import { showToast } from '@/utils/toasts'
import { formatKwanza } from '@/utils/number'
import {
  DEFAULT_DISCOUNT_DRIVER_SHARE_PERCENT,
  DEFAULT_MIN_FINAL_FARE_PERCENT,
  RIDE_TYPE_LABELS,
  VEHICLE_TYPE_LABELS
} from '@rafaelpilartes/kandengue-shared/constants'
import {
  RIDE_TYPES,
  type RideType,
  type VehicleType
} from '@rafaelpilartes/kandengue-shared/enums'
import {
  pricingProfileId,
  validatePricingProfile,
  vehicleTypesForRide
} from '@rafaelpilartes/kandengue-shared/functions'
import type { RateBandInterface } from '@rafaelpilartes/kandengue-shared/interfaces'
import {
  bandFieldKey,
  bandHours,
  bandIndexForPeriod,
  bandName,
  buildProfileDiff,
  buildRideEffects,
  emptyState,
  formToInput,
  hasBigChange,
  mapProfileError,
  previewFare,
  profileToForm,
  type FormState
} from '@/utils/pricingProfileForm'
import { ProfileReview } from './ProfileReview'

// A validação é a da lib, a correr no browser antes de gravar — as faixas a
// cobrir as 24 h sem sobreposição, os payouts a somar 100, a combinação
// corrida × veículo a existir. A API corre-a outra vez ao gravar.

const NBSP = ' '

// Module-level so the dialog's focus effect does not re-run on every render.
const NOTE_REASON = {
  label: 'Nota para o registo (opcional)',
  hint: 'Fica no histórico de preços com o seu nome.',
  placeholder: 'ex.: subida acordada com a direcção a 20/11',
  minLength: 0,
  // The API refuses a note longer than 300 characters.
  maxLength: 300
}

function ActiveSwitch({
  checked,
  onChange
}: {
  checked: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-3 text-sm font-medium text-dark dark:text-light">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label="Perfil activo"
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-200 focus-visible:ring-offset-2 ${
          checked ? 'bg-emerald-600' : 'bg-gray-300 dark:bg-gray-600'
        }`}
      >
        <span
          aria-hidden="true"
          className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
      {checked ? 'Activo' : 'Inactivo'}
    </label>
  )
}

export function PricingProfileFormPage() {
  const navigate = useNavigate()
  const { profileId } = useParams<{ profileId: string }>()
  const [search] = useSearchParams()
  const isEdit = !!profileId

  const { profiles, loading, saveProfile } = usePricingProfilesViewModel()
  const { regions } = useAdminRegionsViewModel()
  const [form, setForm] = useState<FormState>(() => {
    const ride = search.get('ride') as RideType | null
    const vehicle = search.get('vehicle') as VehicleType | null
    const rideType = ride && RIDE_TYPES.includes(ride) ? ride : emptyState.ride_type
    const allowed = vehicleTypesForRide(rideType)
    /*
     * ⚠️ The province comes from the link that opened this form. Falling back
     * to `DEFAULT_REGION` is what the screen did when there was only one
     * region; now that there are 21, a profile created from Benguela's page
     * would silently be a profile for Luanda.
     */
    const region = search.get('region')?.trim().toUpperCase()
    return {
      ...emptyState,
      ...(region ? { region } : {}),
      ride_type: rideType,
      vehicle_type: vehicle && allowed.includes(vehicle) ? vehicle : (allowed[0] ?? 'motorcycle')
    }
  })
  const [submitting, setSubmitting] = useState(false)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [saveError, setSaveError] = useState<string | undefined>()
  // The preview's own inputs: a ride of X km with Y min of waiting, in a band.
  const [previewKm, setPreviewKm] = useState(5)
  const [previewWait, setPreviewWait] = useState(0)
  const [previewBand, setPreviewBand] = useState<number | null>(null)

  const existing = useMemo(
    () => (isEdit ? profiles.find(p => p.id === profileId) ?? null : null),
    [isEdit, profiles, profileId]
  )

  useEffect(() => {
    if (existing) setForm(profileToForm(existing))
  }, [existing])

  /*
   * The seed script's mark: this profile carries Luanda's numbers and nobody
   * has looked at them for this province yet.
   *
   * ⚠️ **Nothing here clears it, and nothing should.** The API's body schema
   * is a closed `z.object`, so zod drops the field on the way in, and
   * `saveProfile` writes with `tx.set` and no merge — the saved document
   * simply no longer has it. Sending it back would be the one way to keep the
   * mark alive past a review.
   */
  const needsReview = existing?.prices_need_review === true

  /*
   * Turning a profile with unreviewed prices ON is the move that asks for a
   * confirmation: from that moment passengers are quoted those numbers.
   *
   * ⚠️ **Already-active is not an activation.** `AO-ICB_delivery_motorcycle`
   * is born active *and* marked, because it mirrors Luanda — asking to confirm
   * a save that changes nothing about its state would train whoever reads it
   * to click through.
   */
  const requiresActivationConfirm =
    needsReview && form.active && existing?.active !== true

  const allowedVehicles = vehicleTypesForRide(form.ride_type)
  const derivedId = pricingProfileId(form.region, form.ride_type, form.vehicle_type)
  const regionName = regions.find(r => r.code === form.region)?.name ?? form.region
  const serviceLabel = `${RIDE_TYPE_LABELS[form.ride_type]} · ${VEHICLE_TYPE_LABELS[form.vehicle_type]}`
  const humanName = `${regionName} · ${serviceLabel}`

  const input = useMemo(() => formToInput(form), [form])
  const savedInput = useMemo(
    () => (existing ? formToInput(profileToForm(existing)) : null),
    [existing]
  )

  // The lib's errors, live, each one with the Portuguese name of its field.
  const errors = useMemo(() => {
    const { note, ...fields } = input
    void note // a nota é da auditoria, não do perfil
    return validatePricingProfile({ ...fields, id: derivedId, version: 0 }).map(
      mapProfileError
    )
  }, [input, derivedId])

  const errorOf = (key: string) => errors.find(e => e.field === key)?.message
  const looseErrors = errors.filter(
    e => !e.field || e.field === 'bands' || e.field === 'service'
  )

  const diff = useMemo(
    () => (savedInput ? buildProfileDiff(savedInput, input) : []),
    [savedInput, input]
  )
  // A new profile always has something to save; an existing one only when it differs.
  // A profile marked for review can be confirmed without touching a number:
  // saving is what removes the mark.
  const hasChanges = isEdit ? diff.length > 0 || needsReview : true
  const effects = useMemo(
    () => (reviewOpen ? buildRideEffects(savedInput, input) : []),
    [reviewOpen, savedInput, input]
  )

  const bandIndex = Math.min(
    previewBand ?? bandIndexForPeriod(form.rate_bands, 'day'),
    form.rate_bands.length - 1
  )
  const preview = useMemo(
    () => previewFare(input, { distance_km: previewKm, wait_minutes: previewWait, bandIndex }),
    [input, previewKm, previewWait, bandIndex]
  )
  // A saved profile that is off sells nothing, so there is no "before" price.
  const previousInactive = !!savedInput && !savedInput.active
  const previousTotal = useMemo(() => {
    if (!savedInput || !savedInput.active) return null
    const before = previewFare(savedInput, {
      distance_km: previewKm,
      wait_minutes: previewWait,
      bandIndex
    })
    return before.ok ? before.fare.total : null
  }, [savedInput, previewKm, previewWait, bandIndex])

  // "With insurance the passenger pays at least X": the lib's own total for a 0 km ride.
  const minimumWithInsurance = useMemo(() => {
    if (!(input.min_fare > 0) || errors.length > 0) return null
    const result = previewFare(input, { distance_km: 0, wait_minutes: 0, bandIndex })
    return result.ok && (result.fare.breakdown.min_fare_adjustment ?? 0) > 0
      ? result.fare.total
      : null
  }, [input, errors.length, bandIndex])

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm(prev => ({ ...prev, [key]: value }))

  const updateBand = (index: number, patch: Partial<RateBandInterface>) =>
    setForm(prev => ({
      ...prev,
      rate_bands: prev.rate_bands.map((band, i) => (i === index ? { ...band, ...patch } : band))
    }))

  const handleRideChange = (rideType: RideType) => {
    const allowed = vehicleTypesForRide(rideType)
    setForm(prev => ({
      ...prev,
      ride_type: rideType,
      vehicle_type: allowed.includes(prev.vehicle_type) ? prev.vehicle_type : (allowed[0] ?? prev.vehicle_type)
    }))
  }

  const performSave = async (note: string) => {
    setSubmitting(true)
    setSaveError(undefined)
    try {
      const saved = await saveProfile.mutateAsync(formToInput({ ...form, note }))
      showToast('success', `Gravado — ${humanName} passou a v${saved.version}.`)
      setReviewOpen(false)
      navigate(
        `${routsNameMain.pricing.profiles}?region=${encodeURIComponent(form.region)}`
      )
    } catch (err) {
      // The dialog stays open with the message inside it, so what was typed is not lost.
      setSaveError((err as Error).message || 'Não foi possível gravar o perfil.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleResolve = (result: ConfirmResult) => {
    if (submitting) return
    if (result === false) {
      setReviewOpen(false)
      setSaveError(undefined)
      return
    }
    void performSave(typeof result === 'object' ? result.reason : '')
  }

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    // `noValidate` keeps the browser's bubbles off the screen's own messages,
    // but its number rules (integers in Kz, 0.1 steps in %) still apply.
    if (!e.currentTarget.checkValidity()) {
      e.currentTarget.reportValidity()
      return
    }
    if (errors.length > 0) {
      showToast('error', 'O perfil tem erros. Corrija-os antes de gravar.')
      return
    }
    if (!hasChanges) return
    setSaveError(undefined)
    setReviewOpen(true)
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
        <p className="text-gray-600 dark:text-gray-300">Perfil não encontrado.</p>
        <Link to={routsNameMain.pricing.profiles} className="text-primary-300 hover:underline dark:text-primary-100">
          Voltar aos perfis
        </Link>
      </div>
    )
  }

  const backTo = `${routsNameMain.pricing.profiles}?region=${encodeURIComponent(form.region)}`
  const advancedDiffers = [
    form.max_surcharge_percent !== emptyState.max_surcharge_percent,
    form.min_final_fare_percent !== DEFAULT_MIN_FINAL_FARE_PERCENT,
    form.discount_driver_share_percent !== DEFAULT_DISCOUNT_DRIVER_SHARE_PERCENT,
    form.utc_offset_minutes !== emptyState.utc_offset_minutes
  ].filter(Boolean).length
  const payoutSum = form.driver_percent + form.company_percent + form.pension_fund_percent
  const payoutOk = Math.abs(payoutSum - 100) <= 1e-3
  const bandHourErrors = form.rate_bands.some(
    (_, i) => !!errorOf(bandFieldKey(i, 'hours'))
  ) || !!errorOf('bands')
  const surchargeCap = Number.isFinite(form.max_surcharge_percent) ? form.max_surcharge_percent : 0

  return (
    <form onSubmit={handleSubmit} className="flex w-full flex-col gap-6" noValidate>
      <PageHeader
        title={isEdit ? humanName : 'Novo perfil de preço'}
        description={
          isEdit
            ? `O preço que o passageiro vê ao pedir este serviço (${serviceLabel}) em ${regionName}.`
            : 'Escolha o serviço e defina os preços. Só os perfis activos entram na cotação.'
        }
        meta={
          existing
            ? `Versão ${existing.version}${existing.updated_at ? ` · actualizado a ${existing.updated_at.toLocaleDateString('pt-AO', { day: '2-digit', month: 'short', year: 'numeric' })}` : ''}`
            : undefined
        }
        breadcrumbs={[
          { label: 'Preços' },
          { label: 'Perfis de preço', to: routsNameMain.pricing.profiles },
          { label: isEdit ? regionName : 'Novo perfil' }
        ]}
        backTo={backTo}
        backLabel="Perfis de preço"
        status={needsReview ? <Badge tone="warning">Preços por rever</Badge> : undefined}
        actions={
          <ActiveSwitch checked={form.active} onChange={v => update('active', v)} />
        }
      />

      {needsReview && (
        <div className="flex flex-row items-start gap-2 rounded-md border border-orange-200 bg-orange-50 p-4 dark:border-orange-800/50 dark:bg-orange-900/20">
          <AlertTriangle
            size={16}
            className="mt-0.5 shrink-0 text-orange-600 dark:text-orange-400"
            aria-hidden="true"
          />
          <div className="flex flex-col gap-1">
            <span className="text-sm font-semibold text-orange-900 dark:text-orange-200">
              Preços por rever
            </span>
            <span className="text-xs text-orange-800 dark:text-orange-300">
              Este perfil foi criado automaticamente com os valores de Luanda e
              ninguém os confirmou para esta província. Ao gravar, a marca
              desaparece — grave só depois de olhar para os números.
            </span>
          </div>
        </div>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="flex min-w-0 flex-col gap-6">
          {!isEdit && (
            <Panel title="Que serviço" description="Não se muda depois: para outro serviço, cria-se outro perfil.">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <SelectField
                  label="Província"
                  value={form.region}
                  error={errorOf('service')}
                  onChange={e => update('region', e.target.value)}
                  options={[
                    ...(regions.some(r => r.code === form.region)
                      ? []
                      : [{ value: form.region, label: form.region }]),
                    ...regions.map(r => ({ value: r.code, label: r.name }))
                  ]}
                />
                <SelectField
                  label="Tipo de corrida"
                  value={form.ride_type}
                  onChange={e => handleRideChange(e.target.value as RideType)}
                  options={RIDE_TYPES.map(t => ({ value: t, label: RIDE_TYPE_LABELS[t] }))}
                />
                <SelectField
                  label="Veículo"
                  hint="Só as combinações que existem."
                  value={form.vehicle_type}
                  onChange={e => update('vehicle_type', e.target.value as VehicleType)}
                  options={allowedVehicles.map(v => ({ value: v, label: VEHICLE_TYPE_LABELS[v] }))}
                />
              </div>
            </Panel>
          )}

          <SettingsGroup
            title="Quanto custa uma corrida"
            description="O preço de partida, por km e por minuto de espera, em cada parte do dia."
            advanced={{
              label: 'Mudar as horas das faixas',
              defaultOpen: bandHourErrors,
              children: (
                <>
                  <p className="text-xs text-gray-600 dark:text-gray-300">
                    As faixas cobrem as 24 h sem se sobreporem; o fim pode passar a
                    meia-noite. O fim não conta: às 17:31 já é a faixa seguinte.
                  </p>
                  {errorOf('bands') && (
                    <p role="alert" className="text-sm text-primary-300 dark:text-primary-100">
                      {errorOf('bands')}
                    </p>
                  )}
                  {form.rate_bands.map((band, i) => (
                    <div key={i} className="grid grid-cols-[1fr_1fr_auto] items-end gap-3">
                      <FormField
                        label={`${bandName(form.rate_bands, i)} · Começa às`}
                        type="time"
                        value={band.start_time}
                        error={errorOf(bandFieldKey(i, 'hours'))}
                        onChange={e => updateBand(i, { start_time: e.target.value })}
                      />
                      <FormField
                        label="Acaba às"
                        type="time"
                        error={errorOf(bandFieldKey(i, 'hours'))}
                        value={band.end_time}
                        onChange={e => updateBand(i, { end_time: e.target.value })}
                      />
                      <Button
                        variant="ghost"
                        aria-label={`Remover ${bandName(form.rate_bands, i)}`}
                        disabled={form.rate_bands.length <= 1}
                        onClick={() => update('rate_bands', form.rate_bands.filter((_, j) => j !== i))}
                        icon={<Trash2 size={16} aria-hidden="true" />}
                      />
                    </div>
                  ))}
                  <Button
                    variant="secondary"
                    size="sm"
                    className="self-start"
                    icon={<Plus size={14} aria-hidden="true" />}
                    onClick={() =>
                      update('rate_bands', [
                        ...form.rate_bands,
                        { start_time: '00:00', end_time: '00:00', base_fare: 0, price_per_km: 0, price_per_minute: 0, wait_time_free_minutes: 0 }
                      ])
                    }
                  >
                    Acrescentar faixa
                  </Button>
                </>
              )
            }}
          >
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {form.rate_bands.map((band, i) => (
                <fieldset
                  key={i}
                  className="flex flex-col gap-4 rounded-lg border border-gray-200 p-4 dark:border-gray-700"
                >
                  <legend className="px-1 text-sm font-semibold text-dark dark:text-light">
                    {bandName(form.rate_bands, i)}
                    <span className="ml-2 font-normal text-gray-500 dark:text-gray-400">
                      {bandHours(band)}
                    </span>
                  </legend>
                  <FormField
                    label="Preço de partida"
                    unit="Kz"
                    type="number"
                    min={0}
                    hint="Cobra-se em qualquer corrida, mesmo de 0 km."
                    value={band.base_fare}
                    error={errorOf(bandFieldKey(i, 'base_fare'))}
                    onChange={e => updateBand(i, { base_fare: Number(e.target.value) })}
                  />
                  <FormField
                    label="Por km"
                    unit="Kz/km"
                    type="number"
                    min={0}
                    hint="Multiplica pela distância da rota."
                    value={band.price_per_km}
                    error={errorOf(bandFieldKey(i, 'price_per_km'))}
                    onChange={e => updateBand(i, { price_per_km: Number(e.target.value) })}
                  />
                  <FormField
                    label="Por minuto de espera, depois dos minutos grátis"
                    unit="Kz/min"
                    type="number"
                    min={0}
                    hint="Só a espera na recolha. O tempo a conduzir não se cobra."
                    value={band.price_per_minute}
                    error={errorOf(bandFieldKey(i, 'price_per_minute'))}
                    onChange={e => updateBand(i, { price_per_minute: Number(e.target.value) })}
                  />
                  <FormField
                    label="Espera grátis"
                    unit="min"
                    type="number"
                    min={0}
                    step={1}
                    hint="Os primeiros minutos de espera não se cobram."
                    value={band.wait_time_free_minutes}
                    error={errorOf(bandFieldKey(i, 'wait_time_free_minutes'))}
                    onChange={e => updateBand(i, { wait_time_free_minutes: Number(e.target.value) })}
                  />
                </fieldset>
              ))}
            </div>
          </SettingsGroup>

          <Panel
            title="Preço mínimo"
            description="Uma corrida curta nunca fica abaixo deste valor. Aplica-se antes do seguro."
          >
            <div className="max-w-md">
              <FormField
                label="Mínimo por corrida"
                unit="Kz"
                type="number"
                min={0}
                hint="0 = sem mínimo. O seguro soma-se por cima: com 1 500 Kz e seguro de 5 %, o passageiro paga 1 575 Kz."
                value={form.min_fare}
                error={errorOf('min_fare')}
                onChange={e => update('min_fare', Number(e.target.value))}
              />
            </div>
            {minimumWithInsurance !== null && (
              <p className="text-sm text-gray-700 dark:text-gray-200">
                Com o seguro de {form.insurance_percent}{NBSP}%, uma corrida curta custa ao
                passageiro <strong>{formatKwanza(minimumWithInsurance)}</strong>.
              </p>
            )}
          </Panel>

          <Panel
            title="Para onde vai o dinheiro"
            description="Como se divide o subtotal. O seguro não se divide."
          >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <FormField
                label="Motorista"
                unit="%"
                type="number"
                min={0}
                max={100}
                step="0.1"
                hint="Do subtotal da corrida."
                value={form.driver_percent}
                error={errorOf('driver_percent')}
                onChange={e => update('driver_percent', Number(e.target.value))}
              />
              <FormField
                label="Empresa"
                unit="%"
                type="number"
                min={0}
                max={100}
                step="0.1"
                hint="Fica também com os cêntimos dos arredondamentos."
                value={form.company_percent}
                error={errorOf('company_percent')}
                onChange={e => update('company_percent', Number(e.target.value))}
              />
              <FormField
                label="Fundo de pensões"
                unit="%"
                type="number"
                min={0}
                max={100}
                step="0.1"
                hint="Não paga parte de nenhum desconto."
                value={form.pension_fund_percent}
                error={errorOf('pension_fund_percent')}
                onChange={e => update('pension_fund_percent', Number(e.target.value))}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <div
                className="flex h-2 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700"
                aria-hidden="true"
              >
                <span className="bg-emerald-600" style={{ width: `${Math.min(100, Math.max(0, form.driver_percent))}%` }} />
                <span className="bg-sky-600" style={{ width: `${Math.min(100, Math.max(0, form.company_percent))}%` }} />
                <span className="bg-amber-500" style={{ width: `${Math.min(100, Math.max(0, form.pension_fund_percent))}%` }} />
              </div>
              <p
                className={`text-xs ${payoutOk ? 'text-gray-600 dark:text-gray-300' : 'text-primary-300 dark:text-primary-100'}`}
                role={payoutOk ? undefined : 'alert'}
              >
                Os três somam 100{NBSP}%. Agora somam {Math.round(payoutSum * 100) / 100}{NBSP}%
                {payoutOk ? ' ✓' : '.'}
              </p>
              {errorOf('payouts') && (
                <p className="text-xs text-primary-300 dark:text-primary-100">{errorOf('payouts')}</p>
              )}
            </div>
          </Panel>

          <Panel title="Seguro" description="Cobrado por cima do subtotal; não se divide.">
            <div className="max-w-md">
              <FormField
                label="Seguro"
                unit="% do subtotal"
                type="number"
                min={0}
                max={100}
                step="0.1"
                hint="Não entra na divisão com o motorista."
                value={form.insurance_percent}
                error={errorOf('insurance_percent')}
                onChange={e => update('insurance_percent', Number(e.target.value))}
              />
            </div>
          </Panel>

          <SettingsGroup
            title="Avançado"
            description="Definições que protegem casos raros. Raramente se mudam."
            advanced={{
              label: `Mostrar as 4 definições${advancedDiffers > 0 ? ` (${advancedDiffers} diferente${advancedDiffers > 1 ? 's' : ''} do habitual)` : ''}`,
              defaultOpen:
                !!errorOf('max_surcharge_percent') ||
                !!errorOf('min_final_fare_percent') ||
                !!errorOf('discount_driver_share_percent'),
              children: (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <FormField
                    label="Tecto dos acréscimos"
                    unit="% de partida + km"
                    type="number"
                    min={0}
                    hint="Por muitas regras que se somem (chuva, hora de ponta), o acréscimo não passa disto."
                    value={form.max_surcharge_percent}
                    error={errorOf('max_surcharge_percent')}
                    onChange={e => update('max_surcharge_percent', Number(e.target.value))}
                  />
                  <FormField
                    label="Garantia ao motorista no fecho"
                    unit="% do cotado"
                    type="number"
                    min={0}
                    max={100}
                    hint="Se a viagem real for mais curta do que a rota, o subtotal não desce abaixo desta parte do que foi cotado."
                    value={form.min_final_fare_percent}
                    error={errorOf('min_final_fare_percent')}
                    onChange={e => update('min_final_fare_percent', Number(e.target.value))}
                  />
                  <FormField
                    label="Parte do desconto paga pelo motorista"
                    unit="% do desconto"
                    type="number"
                    min={0}
                    max={100}
                    hint="Numa promoção, o resto sai da empresa; o fundo nunca absorve."
                    value={form.discount_driver_share_percent}
                    error={errorOf('discount_driver_share_percent')}
                    onChange={e => update('discount_driver_share_percent', Number(e.target.value))}
                  />
                  <FormField
                    label="Fuso horário"
                    unit="min de UTC"
                    type="number"
                    hint="Angola: 60. Muda a hora a que as faixas começam."
                    value={form.utc_offset_minutes}
                    onChange={e => update('utc_offset_minutes', Number(e.target.value))}
                  />
                </div>
              )
            }}
          >
            <p className="text-sm text-gray-600 dark:text-gray-300">
              Tecto dos acréscimos {form.max_surcharge_percent}{NBSP}% · garantia no fecho{' '}
              {form.min_final_fare_percent}{NBSP}% · desconto pago pelo motorista{' '}
              {form.discount_driver_share_percent}{NBSP}% · fuso {form.utc_offset_minutes} min.
            </p>
          </SettingsGroup>
        </div>

        <div className="xl:sticky xl:top-4">
          <FarePreview
            distanceKm={previewKm}
            waitMinutes={previewWait}
            onDistanceChange={setPreviewKm}
            onWaitChange={setPreviewWait}
            bands={form.rate_bands.map((_, index) => ({
              index,
              label: bandName(form.rate_bands, index)
            }))}
            bandIndex={bandIndex}
            onBandChange={setPreviewBand}
            result={preview}
            previousTotal={previousTotal}
            previousInactive={previousInactive}
            hasErrors={errors.length > 0}
            inactive={!form.active}
            surchargeCapPercent={surchargeCap}
            simulatorHref={routsNameMain.pricing.simulator}
          />
        </div>
      </div>

      {looseErrors.length > 0 && (
        <div role="alert" className="rounded-md bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-900/20 dark:text-amber-200">
          <p className="mb-1 font-semibold">Corrija antes de gravar:</p>
          <ul className="list-disc pl-5">
            {looseErrors.map(e => (
              <li key={e.message}>{e.message}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-col gap-3 rounded-md bg-light p-4 dark:bg-dark md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-sm text-gray-600 dark:text-gray-300" aria-live="polite">
            {!isEdit
              ? 'Perfil novo, por gravar.'
              : diff.length === 0 && needsReview
                ? 'Preços por confirmar: grave para tirar a marca.'
                : hasChanges
                ? `${diff.length} ${diff.length === 1 ? 'alteração por gravar' : 'alterações por gravar'}`
                : 'Nada para gravar.'}
          </span>
          <div className="max-w-xs">
            <CopyField value={derivedId} />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={backTo}
            className="inline-flex h-10 items-center rounded-lg border border-gray-300 px-4 text-sm font-medium text-gray-800 hover:bg-gray-100 dark:border-gray-600 dark:text-gray-100 dark:hover:bg-gray-700"
          >
            Cancelar
          </Link>
          <Button type="submit" disabled={errors.length > 0 || !hasChanges || submitting}>
            Rever e gravar
          </Button>
        </div>
      </div>

      {reviewOpen && (
        <ConfirmModal
          isOpen
          size="lg"
          title={`Rever alterações — ${humanName}`}
          tone={requiresActivationConfirm ? 'danger' : 'primary'}
          confirmLabel={
            !isEdit
              ? 'Criar perfil'
              : requiresActivationConfirm
                ? 'Sim, activar e gravar'
                : `Gravar v${(existing?.version ?? 0) + 1}`
          }
          cancelLabel="Voltar a editar"
          busy={submitting}
          error={saveError}
          reason={NOTE_REASON}
          onResolve={handleResolve}
        >
          <ProfileReview
            serviceName={humanName}
            isNew={!isEdit}
            rows={diff}
            effects={effects}
            bigChange={isEdit && hasBigChange(effects, diff)}
            needsReviewActivation={requiresActivationConfirm}
            needsReview={needsReview}
          />
        </ConfirmModal>
      )}
    </form>
  )
}
