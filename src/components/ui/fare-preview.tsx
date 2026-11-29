import type {
  PricingSnapshotInterface,
  RideFareV2Interface
} from '@rafaelpilartes/kandengue-shared/interfaces'
import { Link } from 'react-router-dom'
import { AlertTriangle, Info } from 'lucide-react'
import { FormField } from '@/components/ui/field'
import { formatKwanza } from '@/utils/number'
import type { SimulationResult } from '@/utils/simulateFare'
import { cn } from '@/lib/tailwind-merge'

/** One line of a fare, label on the left and the amount on the right. */
export function FareLine({
  label,
  value,
  hint,
  strong
}: {
  label: string
  value: number
  hint?: string
  strong?: boolean
}) {
  return (
    <div className="flex flex-row items-baseline justify-between gap-4 py-2">
      <span
        className={cn(
          'text-sm',
          strong
            ? 'font-bold text-dark dark:text-light'
            : 'text-gray-600 dark:text-gray-300'
        )}
      >
        {label}
        {hint && (
          <span className="block text-[11px] text-gray-500 dark:text-gray-400">
            {hint}
          </span>
        )}
      </span>
      <span
        className={cn(
          'whitespace-nowrap tabular-nums',
          strong
            ? 'text-base font-bold text-dark dark:text-light'
            : 'text-sm text-gray-700 dark:text-gray-200'
        )}
      >
        {formatKwanza(value)}
      </span>
    </div>
  )
}

/** A share of the fare: who receives it and how much. */
export function PayoutCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col gap-1 rounded-md bg-gray-50 p-3 dark:bg-gray-800">
      <span className="text-xs text-gray-500 dark:text-gray-400">{label}</span>
      <span
        className={cn(
          'text-base font-bold tabular-nums',
          value < 0
            ? 'text-primary-300 dark:text-primary-100'
            : 'text-dark dark:text-light'
        )}
      >
        {formatKwanza(value)}
      </span>
    </div>
  )
}

/** The calculation, line by line, in the order the lib does it. */
export function FareBreakdown({
  snapshot,
  fare
}: {
  snapshot: PricingSnapshotInterface
  fare: RideFareV2Interface
}) {
  const b = fare.breakdown
  const band = snapshot.rate_band
  return (
    <div className="flex flex-col divide-y divide-gray-100 dark:divide-gray-700">
      <FareLine
        label="Preço de partida"
        value={b.base_fare}
        hint={`faixa: ${formatKwanza(band.base_fare)}`}
      />
      <FareLine
        label="Distância"
        value={b.distance_cost}
        hint={`${formatKwanza(band.price_per_km)}/km`}
      />
      <FareLine
        label="Espera"
        value={b.wait_cost}
        hint={`${formatKwanza(band.price_per_minute)}/min depois de ${band.wait_time_free_minutes} min grátis`}
      />
      {!!b.surcharge_amount && (
        <FareLine label="Acréscimo das regras" value={b.surcharge_amount} />
      )}
      {!!b.min_fare_adjustment && (
        <FareLine
          label="Ajuste ao mínimo do perfil"
          value={b.min_fare_adjustment}
          hint={`mínimo: ${formatKwanza(snapshot.min_fare)}`}
        />
      )}
      {!!b.min_final_adjustment && (
        <FareLine label="Ajuste ao limite inferior" value={b.min_final_adjustment} />
      )}
      <FareLine label="Subtotal" value={b.subtotal} strong />
      <FareLine
        label="Seguro"
        value={b.insurance_fee}
        hint={`${snapshot.insurance_percent} % — cobra-se por cima e não se reparte`}
      />
      <FareLine label="Bruto" value={b.gross_amount} strong />
      {!!b.discount && (
        <FareLine label="Desconto" value={-b.discount} hint="limitado ao subtotal" />
      )}
      <FareLine label="Total" value={fare.total} strong />
    </div>
  )
}

/**
 * The side panel of the price form: "A ride of X km with Y min of waiting
 * costs Z". It only shows what it is given — the figure comes from
 * `simulateFare`, called by the page with the profile being edited.
 */
export function FarePreview({
  distanceKm,
  waitMinutes,
  onDistanceChange,
  onWaitChange,
  time,
  onTimeChange,
  appliedBandLabel,
  result,
  previousTotal,
  previousInactive = false,
  hasErrors,
  inactive,
  surchargeCapPercent,
  simulatorHref
}: {
  distanceKm: number
  waitMinutes: number
  onDistanceChange: (value: number) => void
  onWaitChange: (value: number) => void
  /** Local time of the ride, `HH:mm`, in the profile's time zone. */
  time: string
  onTimeChange: (value: string) => void
  /** The band that time falls in; `null` when no band covers it. */
  appliedBandLabel: string | null
  result: SimulationResult
  /** The saved profile's total for the same ride; `null` for a new profile. */
  previousTotal: number | null
  /** The saved profile is off: there was no price to compare with. */
  previousInactive?: boolean
  /** The form has validation errors, so there is no figure to show. */
  hasErrors: boolean
  /** The profile is off: the figure is what it WOULD cost. */
  inactive: boolean
  surchargeCapPercent: number
  simulatorHref: string
}) {
  // No band covers the chosen time: there is no price to show for it.
  const noBand = appliedBandLabel === null
  const ok = !hasErrors && !noBand && result.ok ? result : null
  const total = ok?.fare.total ?? null

  return (
    <aside
      aria-label="Pré-visualização do preço"
      className="flex w-full flex-col gap-5 rounded-md bg-light p-6 dark:bg-dark"
    >
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold text-dark dark:text-light">
          Pré-visualização
        </h2>
        <p className="text-sm text-gray-600 dark:text-gray-300">
          Com os valores que está a escrever, ainda por gravar.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 xl:grid-cols-1 2xl:grid-cols-3">
        <FormField
          label="Distância"
          unit="km"
          type="number"
          min={0}
          step={0.5}
          value={distanceKm}
          onChange={e => onDistanceChange(Number(e.target.value))}
        />
        <FormField
          label="Espera"
          unit="min"
          type="number"
          min={0}
          step={1}
          value={waitMinutes}
          onChange={e => onWaitChange(Number(e.target.value))}
        />
        <FormField
          label="Hora da corrida"
          type="time"
          value={time}
          onChange={e => onTimeChange(e.target.value)}
        />
      </div>
      <p className="-mt-2 text-sm text-gray-600 dark:text-gray-300">
        {appliedBandLabel ? (
          <>
            Aplica-se:{' '}
            <strong className="text-dark dark:text-light">{appliedBandLabel}</strong>
          </>
        ) : (
          'Nenhuma faixa cobre esta hora.'
        )}
      </p>

      {hasErrors ? (
        <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-900/20 dark:text-amber-200">
          Corrija os campos assinalados para ver o preço.
        </p>
      ) : noBand ? null : !result.ok ? (
        <p role="alert" className="rounded-md bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-900/20 dark:text-amber-200">
          {result.error}
        </p>
      ) : (
        ok && (
          <>
            <div className="flex flex-col gap-1">
              <p className="text-sm text-gray-600 dark:text-gray-300">
                Uma corrida de {distanceKm} km com {waitMinutes} min de espera custa
              </p>
              <p className="text-3xl font-bold tabular-nums text-dark dark:text-light">
                {formatKwanza(ok.fare.total)}
              </p>
            </div>
            <FareBreakdown snapshot={ok.snapshot} fare={ok.fare} />
            <div className="grid grid-cols-3 gap-2">
              <PayoutCard label="Motorista" value={ok.fare.payouts.driver_earnings} />
              <PayoutCard label="Empresa" value={ok.fare.payouts.company_earnings} />
              <PayoutCard label="Fundo" value={ok.fare.payouts.pension_fund} />
            </div>
          </>
        )
      )}

      {previousInactive && (
        <p className="text-sm text-gray-600 dark:text-gray-300">
          Antes desta edição:{' '}
          <strong className="text-dark dark:text-light">Sem serviço</strong>
        </p>
      )}

      {!noBand && previousTotal !== null && (
        <p className="text-sm text-gray-600 dark:text-gray-300">
          Antes desta edição:{' '}
          <strong className="text-dark dark:text-light">
            {formatKwanza(previousTotal)}
          </strong>
          {total !== null && total === previousTotal && ' (igual)'}
        </p>
      )}

      {inactive && (
        <p className="flex items-start gap-2 text-xs text-amber-800 dark:text-amber-300">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
          Perfil inactivo: os passageiros não vêem este preço enquanto não for activado.
        </p>
      )}

      <div className="flex items-start gap-2 rounded-md bg-gray-50 p-3 text-xs text-gray-600 dark:bg-gray-800 dark:text-gray-300">
        <Info size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
        <p>
          Não inclui acréscimos (chuva, hora de ponta; até +{surchargeCapPercent} %
          de partida + km), promoções, nem o acerto do fim da corrida com a
          distância percorrida e a espera real.{' '}
          <Link
            to={simulatorHref}
            className="font-medium text-primary-300 hover:underline dark:text-primary-100"
          >
            Simular com acréscimos e promoções
          </Link>
        </p>
      </div>
    </aside>
  )
}
