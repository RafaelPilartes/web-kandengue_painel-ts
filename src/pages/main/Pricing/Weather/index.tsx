import { useState } from 'react'
import { CloudRain, RotateCcw, Sun } from 'lucide-react'
import {
  WEATHER_AUTO_MAX_AGE_MINUTES,
  WEATHER_CONDITION_LABELS,
  WEATHER_MANUAL_OVERRIDE_DEFAULT_MINUTES,
  WEATHER_MANUAL_OVERRIDE_MAX_MINUTES,
  WEATHER_SOURCE_LABELS
} from '@rafaelpilartes/kandengue-shared/constants'
import type { WeatherCondition } from '@rafaelpilartes/kandengue-shared/types'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/field'
import { PageHeader } from '@/components/ui/page-header'
import { Panel } from '@/components/ui/panel'
import { Segmented } from '@/components/ui/segmented'
import { useConfirm } from '@/hooks/useConfirm'
import { showToast } from '@/utils/toasts'
import { useWeatherViewModel } from '@/viewModels/WeatherViewModel'
import { formatDateTimeFromFirestore } from '@/utils/date'

/** Minutos até uma data, ou `null` se já passou. */
function minutosAte(date: Date): number | null {
  const diff = date.getTime() - Date.now()
  return diff > 0 ? Math.ceil(diff / 60_000) : null
}

function duracao(minutos: number): string {
  if (minutos < 60) return `${minutos} min`
  const h = Math.floor(minutos / 60)
  const m = minutos % 60
  return m === 0 ? `${h} h` : `${h} h ${m} min`
}

const DURACOES = [60, WEATHER_MANUAL_OVERRIDE_DEFAULT_MINUTES, 240, WEATHER_MANUAL_OVERRIDE_MAX_MINUTES]

/**
 * A chuva manual.
 *
 * O clima entra no preço por regras de acréscimo condicionais, e a leitura
 * automática pode falhar ou atrasar-se. Este ecrã mostra as duas fontes e,
 * sobretudo, **qual delas está a contar agora** — que é a única pergunta que
 * importa quando se está a decidir se se liga a chuva à mão.
 *
 * A duração é obrigatória por desenho: uma chuva manual sem fim era uma
 * chuva esquecida a cobrar acréscimo em dias de sol.
 */
export function WeatherPage() {
  const {
    weather,
    isLoadingWeather,
    refetchWeather,
    setOverride,
    clearOverride
  } = useWeatherViewModel()
  const confirm = useConfirm()

  const [condition, setCondition] = useState<WeatherCondition>('rain_light')
  const [minutes, setMinutes] = useState<number>(
    WEATHER_MANUAL_OVERRIDE_DEFAULT_MINUTES
  )
  const [reason, setReason] = useState('')

  const state = weather?.state ?? null
  const resolved = weather?.resolved ?? null
  const override = state?.manual_override ?? null
  const auto = state?.auto ?? null

  const remaining = override ? minutosAte(override.expires_at) : null
  const active = remaining !== null

  const autoAge = auto
    ? Math.floor((Date.now() - auto.observed_at.getTime()) / 60_000)
    : null
  const autoStale = autoAge !== null && autoAge > WEATHER_AUTO_MAX_AGE_MINUTES

  async function handleActivate() {
    const confirmed = await confirm({
      title: `Activar ${WEATHER_CONDITION_LABELS[condition].toLowerCase()}?`,
      description:
        `Durante ${duracao(minutes)}. Enquanto estiver activa, as regras de ` +
        'acréscimo por chuva aplicam-se a todas as cotações novas.' +
        (active ? ' Isto substitui a chuva manual que já está activa.' : ''),
      confirmLabel: 'Activar chuva manual'
    })
    if (!confirmed) return

    try {
      await setOverride.mutateAsync({
        condition,
        duration_minutes: minutes,
        reason: reason || undefined
      })
      setReason('')
      showToast('success', 'Chuva manual activada.')
    } catch (error) {
      showToast(
        'error',
        error instanceof Error
          ? error.message
          : 'Não foi possível activar a chuva manual.'
      )
    }
  }

  async function handleClear() {
    const confirmed = await confirm({
      title: 'Voltar ao automático?',
      description: 'As cotações novas passam a usar a leitura automática.',
      confirmLabel: 'Voltar ao automático'
    })
    if (!confirmed) return

    try {
      await clearOverride.mutateAsync()
      showToast('success', 'De volta ao automático.')
    } catch (error) {
      showToast(
        'error',
        error instanceof Error
          ? error.message
          : 'Não foi possível voltar ao automático.'
      )
    }
  }

  return (
    <div className="flex h-full w-full flex-col gap-6">
      <PageHeader
        title="Chuva manual"
        description="O clima entra no preço pelas regras de acréscimo. Quando a leitura automática não acompanha o que se vê na rua, activa-se à mão — sempre com um fim. Vale só para Luanda."
        breadcrumbs={[{ label: 'Preços' }, { label: 'Chuva manual' }]}
      />

      {isLoadingWeather ? (
        <div className="flex flex-col gap-6" aria-busy="true">
          <div className="h-48 animate-pulse rounded-md bg-gray-200 dark:bg-gray-700" />
        </div>
      ) : (
        <div className="grid w-full items-start gap-6 lg:grid-cols-2">
          {/* O que está a contar AGORA. É a pergunta do ecrã. */}
          <Panel>
            <div className="flex flex-row flex-wrap items-center justify-between gap-4">
              <div className="flex flex-col gap-1">
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  A contar agora em Luanda
                </span>
                <span className="flex items-center gap-2 text-2xl font-bold text-dark dark:text-light">
                  {resolved?.condition === 'clear' ? (
                    <Sun size={24} className="text-amber-500" aria-hidden="true" />
                  ) : (
                    <CloudRain size={24} className="text-sky-500" aria-hidden="true" />
                  )}
                  {resolved ? WEATHER_CONDITION_LABELS[resolved.condition] : '—'}
                </span>
                {resolved && (
                  <span className="text-xs text-gray-500 dark:text-gray-400">
                    {WEATHER_SOURCE_LABELS[resolved.source]}
                  </span>
                )}
              </div>

              <div className="flex flex-row items-center gap-3">
                <Badge tone={active ? 'info' : 'success'}>
                  {active ? 'Manual' : 'Automático'}
                </Badge>
                <Button
                  variant="secondary"
                  icon={<RotateCcw size={16} aria-hidden="true" />}
                  onClick={() => refetchWeather()}
                >
                  Reler agora
                </Button>
              </div>
            </div>

            <div className="grid gap-4 border-t border-gray-200 pt-4 dark:border-gray-700 sm:grid-cols-2">
              {/* Última leitura automática */}
              <div className="flex flex-col gap-1">
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  Última leitura automática
                </span>
                {auto ? (
                  <>
                    <span className="text-sm font-semibold text-dark dark:text-light">
                      {WEATHER_CONDITION_LABELS[auto.condition]} ·{' '}
                      {auto.precipitation_mm_h} mm/h
                    </span>
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      {formatDateTimeFromFirestore(auto.observed_at).date} às{' '}
                      {formatDateTimeFromFirestore(auto.observed_at).time}
                      {autoAge !== null ? ` · há ${duracao(autoAge)}` : ''}
                    </span>
                    {autoStale && (
                      // Uma leitura acima dos 30 min deixa de valer: o motor
                      // volta a "sem chuva". É aqui que se vê que o job de
                      // clima parou.
                      <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                        Acima dos {WEATHER_AUTO_MAX_AGE_MINUTES} min — o motor já
                        não a usa
                      </span>
                    )}
                  </>
                ) : (
                  <span className="text-sm text-gray-500 dark:text-gray-400">
                    Nenhuma leitura gravada
                  </span>
                )}
              </div>

              {/* Chuva manual */}
              <div className="flex flex-col gap-1">
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  Chuva manual
                </span>
                {active && override ? (
                  <>
                    <span className="text-sm font-semibold text-dark dark:text-light">
                      {WEATHER_CONDITION_LABELS[override.condition]} · termina em{' '}
                      {duracao(remaining)}
                    </span>
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      Até às {formatDateTimeFromFirestore(override.expires_at).time}
                    </span>
                    {override.reason && (
                      <span className="text-xs italic text-gray-600 dark:text-gray-300">
                        “{override.reason}”
                      </span>
                    )}
                  </>
                ) : (
                  <span className="text-sm text-gray-500 dark:text-gray-400">
                    {override ? 'Expirou — já não conta' : 'Nenhuma activa'}
                  </span>
                )}
              </div>
            </div>

            {active && (
              <Button
                variant="secondary"
                className="self-start"
                loading={clearOverride.isPending}
                onClick={() => void handleClear()}
              >
                Voltar ao automático agora
              </Button>
            )}
          </Panel>

          {/* Activar */}
          <Panel title={active ? 'Substituir a chuva manual' : 'Activar chuva manual'}>
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium text-gray-700 dark:text-gray-200">
                Condição
              </span>
              <Segmented
                label="Condição"
                value={condition}
                onChange={setCondition}
                options={(['rain_light', 'rain_heavy', 'clear'] as WeatherCondition[]).map(
                  c => ({ value: c, label: WEATHER_CONDITION_LABELS[c] })
                )}
              />
              {condition === 'clear' && (
                // Forçar "sem chuva" é um caso real: a leitura automática diz
                // que chove e na rua não chove.
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  Força "sem chuva" mesmo que a leitura automática diga o
                  contrário.
                </span>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium text-gray-700 dark:text-gray-200">
                Duração
              </span>
              <Segmented
                label="Duração"
                value={String(minutes)}
                onChange={v => setMinutes(Number(v))}
                options={DURACOES.map(m => ({
                  value: String(m),
                  label:
                    m === WEATHER_MANUAL_OVERRIDE_DEFAULT_MINUTES
                      ? `${duracao(m)} (habitual)`
                      : duracao(m)
                }))}
              />
              <span className="text-xs text-gray-500 dark:text-gray-400">
                O máximo é {duracao(WEATHER_MANUAL_OVERRIDE_MAX_MINUTES)}; o
                servidor também o confirma.
              </span>
            </div>

            <div className="max-w-xl">
              <FormField
                label="Motivo (opcional)"
                hint="Fica no documento e na auditoria."
                value={reason}
                onChange={e => setReason(e.target.value)}
                maxLength={200}
                placeholder="Ex.: chuva forte na Marginal, leitura automática não acompanha"
              />
            </div>

            <Button
              className="self-start"
              loading={setOverride.isPending}
              onClick={() => void handleActivate()}
            >
              {`Activar ${WEATHER_CONDITION_LABELS[condition].toLowerCase()} por ${duracao(minutes)}`}
            </Button>
          </Panel>
        </div>
      )}
    </div>
  )
}
