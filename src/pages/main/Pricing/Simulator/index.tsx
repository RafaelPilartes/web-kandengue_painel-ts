import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Spinner } from 'phosphor-react'
import { AlertTriangle, Calculator } from 'lucide-react'
import {
  DAY_OF_WEEK_LABELS,
  DAYS_OF_WEEK,
  DEFAULT_REGION,
  RIDE_TYPE_LABELS,
  VEHICLE_TYPE_LABELS,
  WEATHER_CONDITION_LABELS,
  WEATHER_CONDITIONS
} from '@rafaelpilartes/kandengue-shared/constants'
import type {
  PricingProfileInterface,
  PricingSnapshotInterface,
  RideFareV2Interface
} from '@rafaelpilartes/kandengue-shared/interfaces'
import { simulateFare } from '@/utils/simulateFare'
import type { DayOfWeek, WeatherCondition } from '@rafaelpilartes/kandengue-shared/types'

import { Badge } from '@/components/ui/badge'
import { FormField, SelectField } from '@/components/ui/field'
import { FareBreakdown, PayoutCard } from '@/components/ui/fare-preview'
import { PageHeader } from '@/components/ui/page-header'
import { Panel } from '@/components/ui/panel'
import { Segmented } from '@/components/ui/segmented'
import { DetailTabs } from '@/components/ui/tabs'
import { stackGroupLabel } from '@/constants/pricingLabels'
import { routsNameMain } from '@/constants/routsName'
import {
  usePricingProfilesViewModel,
  usePricingRulesViewModel
} from '@/viewModels/PricingViewModel'
import { formatKwanza } from '@/utils/number'

/**
 * Simulador de tarifas. **Só leitura — não grava nada.**
 *
 * Corre o `buildPricingSnapshot` e o `computeFare` da lib no browser, com os
 * perfis e as regras que estão em produção. É o mesmo código que o servidor
 * corre ao cotar: se o simulador e a cotação discordarem, é porque os dados
 * mudaram entre as duas, não porque há duas contas.
 *
 * Não usa a rota de cotação de propósito: um `POST /pricing/quote` **grava**
 * um documento em `fareQuotes` e consome uma cotação. Simular cem cenários
 * deixava cem cotações para o TTL limpar.
 */
export function SimulatorPage() {
  const { profiles, loading: loadingProfiles } = usePricingProfilesViewModel()
  const { rules, loading: loadingRules } = usePricingRulesViewModel()

  const [profileId, setProfileId] = useState<string>('')
  const [distanceKm, setDistanceKm] = useState<number>(5)
  const [waitMinutes, setWaitMinutes] = useState<number>(0)
  const [day, setDay] = useState<DayOfWeek>(1)
  const [hour, setHour] = useState<number>(10)
  const [minute, setMinute] = useState<number>(0)
  const [weather, setWeather] = useState<WeatherCondition>('clear')
  const [discount, setDiscount] = useState<number>(0)

  const inRegion = useMemo(() => profiles.filter(p => p.region === DEFAULT_REGION), [profiles])

  const profile: PricingProfileInterface | null = useMemo(() => {
    if (profileId) return inRegion.find(p => p.id === profileId) ?? null
    // Por omissão, o primeiro activo — é o que está a ser vendido.
    return inRegion.find(p => p.active) ?? inRegion[0] ?? null
  }, [inRegion, profileId])

  const result = useMemo(() => {
    if (!profile) return null
    return simulateFare({
      profile,
      rules,
      day_of_week: day,
      hour,
      minute,
      weather,
      distance_km: distanceKm,
      wait_minutes: waitMinutes,
      discount
    })
  }, [profile, rules, day, hour, minute, weather, distanceKm, waitMinutes, discount])

  const header = (
    <PageHeader
      title="Simulador de tarifas"
      description="Corre o mesmo cálculo que o servidor corre ao cotar, com os perfis e as regras que estão em produção. Não grava nada — nem cotações."
      breadcrumbs={[{ label: 'Preços' }, { label: 'Simulador de tarifas' }]}
    />
  )

  if (loadingProfiles || loadingRules) {
    return (
      <div className="flex w-full flex-col gap-6">
        {header}
        <div className="flex w-full justify-center py-16">
          <Spinner size={28} className="animate-spin text-primary-200" />
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-full w-full flex-col gap-6">
      {header}

      <div className="grid w-full gap-6 lg:grid-cols-5">
        <Panel title="Cenário" className="lg:col-span-2">
          <SelectField
            label="Perfil: corrida e veículo"
            value={profile?.id ?? ''}
            onChange={e => setProfileId(e.target.value)}
            options={inRegion.map(p => ({
              value: p.id,
              label: `${RIDE_TYPE_LABELS[p.ride_type]} · ${VEHICLE_TYPE_LABELS[p.vehicle_type]}${p.active ? '' : ' (inactivo)'}`
            }))}
          />

          <div className="grid grid-cols-2 gap-4">
            <FormField
              label="Distância"
              unit="km"
              type="number"
              min={0}
              step={0.1}
              value={distanceKm}
              onChange={e => setDistanceKm(Number(e.target.value))}
            />
            <FormField
              label="Espera"
              unit="min"
              type="number"
              min={0}
              value={waitMinutes}
              onChange={e => setWaitMinutes(Number(e.target.value))}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-gray-700 dark:text-gray-200">
              Dia da semana
            </span>
            <Segmented
              label="Dia da semana"
              value={String(day)}
              onChange={v => setDay(Number(v) as DayOfWeek)}
              options={DAYS_OF_WEEK.map(d => ({
                value: String(d),
                label: DAY_OF_WEEK_LABELS[d]
              }))}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <FormField
              label="Hora"
              type="number"
              min={0}
              max={23}
              value={hour}
              onChange={e => setHour(Number(e.target.value))}
            />
            <FormField
              label="Minuto"
              type="number"
              min={0}
              max={59}
              value={minute}
              onChange={e => setMinute(Number(e.target.value))}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-gray-700 dark:text-gray-200">Clima</span>
            <Segmented
              label="Clima"
              value={weather}
              onChange={v => setWeather(v)}
              options={WEATHER_CONDITIONS.map(c => ({
                value: c,
                label: WEATHER_CONDITION_LABELS[c]
              }))}
            />
          </div>

          <FormField
            label="Desconto de promoção"
            unit="Kz"
            type="number"
            min={0}
            value={discount}
            onChange={e => setDiscount(Number(e.target.value))}
          />
        </Panel>

        <Panel
          title="Resultado"
          className="lg:col-span-3"
          actions={<Calculator size={18} className="text-gray-400" aria-hidden="true" />}
        >
          {!result ? (
            <p className="text-sm text-gray-600 dark:text-gray-300">
              Nenhum perfil de preço nesta província.
            </p>
          ) : !result.ok ? (
            <div className="flex flex-row items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-4 dark:border-amber-800/50 dark:bg-amber-900/20">
              <AlertTriangle
                size={16}
                className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400"
                aria-hidden="true"
              />
              <p className="text-sm text-gray-700 dark:text-gray-200">{result.error}</p>
            </div>
          ) : (
            <Breakdown
              snapshot={result.snapshot}
              fare={result.fare}
              time={`${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`}
              day={day}
            />
          )}
        </Panel>
      </div>
      <p className="text-xs text-gray-500 dark:text-gray-400">
        Para editar os preços:{' '}
        <Link
          className="font-medium text-primary-300 hover:underline dark:text-primary-100"
          to={routsNameMain.pricing.profiles}
        >
          Perfis de preço
        </Link>
        .
      </p>
    </div>
  )
}

function Breakdown({
  snapshot,
  fare,
  time,
  day
}: {
  snapshot: PricingSnapshotInterface
  fare: RideFareV2Interface
  time: string
  day: DayOfWeek
}) {
  const b = fare.breakdown
  const band = snapshot.rate_band

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-row flex-wrap items-baseline justify-between gap-2">
        <span className="text-3xl font-bold tabular-nums text-dark dark:text-light">
          {formatKwanza(fare.total)}
        </span>
        <Badge tone="info">
          {`${DAY_OF_WEEK_LABELS[day]} ${time} · faixa ${band.start_time}–${band.end_time}`}
        </Badge>
      </div>

      {/* The three views of one result: the sum, who gets what, which rules entered. */}
      <DetailTabs
        defaultValue="calc"
        tabs={[
          {
            value: 'calc',
            label: 'A conta',
            content: (
              <>
                <FareBreakdown snapshot={snapshot} fare={fare} />
              </>
            )
          },
          {
            value: 'split',
            label: 'Repartição',
            content: (
              <div>
                <div className="grid grid-cols-3 gap-3">
                  <PayoutCard label="Motorista" value={fare.payouts.driver_earnings} />
                  <PayoutCard label="Empresa" value={fare.payouts.company_earnings} />
                  <PayoutCard label="Fundo" value={fare.payouts.pension_fund} />
                </div>
              </div>
            )
          },
          {
            value: 'rules',
            label: 'Regras aplicadas',
            content: (
              <div>
                {snapshot.applied_rules.length === 0 ? (
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Nenhuma regra de acréscimo corresponde a este cenário.
                  </p>
                ) : (
                  <ul className="flex flex-col gap-1">
                    {snapshot.applied_rules.map(rule => (
                      <li
                        key={rule.rule_id}
                        className="flex flex-row justify-between gap-4 text-xs text-gray-700 dark:text-gray-200"
                      >
                        <span>
                          {rule.name}{' '}
                          <span className="text-gray-500 dark:text-gray-400">
                            (grupo {stackGroupLabel(rule.stack_group)} · v{rule.rule_version})
                          </span>
                        </span>
                        <span className="whitespace-nowrap font-semibold">
                          {rule.kind === 'percent'
                            ? `+${rule.value} %`
                            : `+${formatKwanza(rule.value)}`}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                {!!b.surcharge_amount && (
                  <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                    O acréscimo está limitado a {snapshot.max_surcharge_percent} % de partida + km —
                    o tecto aplica-se à soma, não regra a regra.
                  </p>
                )}
              </div>
            )
          }
        ]}
      />
    </div>
  )
}
