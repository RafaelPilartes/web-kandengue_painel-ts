import { useEffect, useState } from 'react'
import { CheckCircle2, Info, TicketPercent } from 'lucide-react'

import { BadgeSimple } from '@/components/badge/BadgeSimple'
import { PageHeader } from '@/components/ui/page-header'
import { Section } from '@/components/ui/panel'
import { EmptyState } from '@/components/ui/empty-state'
import { PersonName } from '@/components/ui/entity-name'
import { Button } from '@/components/ui/button'
import { useConfirm } from '@/hooks/useConfirm'
import { showToast } from '@/utils/toasts'
import { FareReviewMap } from './FareReviewMap'

import {
  useRidesActions,
  useRidesCount,
  useRidesList
} from '@/viewModels/RideViewModel'
import { ListFooter } from '@/components/ListFooter'
import { KpiValue } from '@/components/ui/summary-state'
import type { RideEntity } from '@/core/entities/Ride'
import {
  compareQuotedToCharged,
  failedReservation,
  forcedCloseReason,
  reviewFlagExplanation,
  reviewFlagLabel,
  fareDistance,
  signedDeviationPercent
} from '@/helpers/fareReview'
import type { FareComparison } from '@/helpers/fareReview'
import type { RideReviewFlag } from '@rafaelpilartes/kandengue-shared/types'
import { mapApiError, stripMarkdown } from '@/helpers/apiError'
import { auditService } from '@/observability/audit'
import { formatDateTimeFromFirestore } from '@/utils/date'
import { formatKwanza } from '@/utils/number'
import {
  FARE_DISTANCE_SOURCE_LABELS,
  TRACK_END_REFERENCE_LABELS,
  TRACK_UNRELIABLE_REASON_HINTS,
  TRACK_UNRELIABLE_REASON_LABELS
} from '@rafaelpilartes/kandengue-shared/constants'
import { RIDE_TYPE_LABELS, VEHICLE_TYPE_LABELS } from '@rafaelpilartes/kandengue-shared/constants'

/**
 * As corridas cujo fecho de tarifa pede confirmação humana.
 *
 * Marca-as o servidor, no `resolveFareDistance`: ou o desvio entre a
 * distância cobrada e a cotada passou os 40 %, ou o percurso acabou longe do
 * destino pedido sem a app ter gravado onde concluiu.
 *
 * **Esta fase não altera tarifas.** "Marcar como revista" só registra quem
 * olhou e quando — as regras negam ao cliente, admin incluído, tocar no
 * `fare`.
 */
/**
 * Os motivos por que uma corrida cai neste ecrã, e o filtro que os separa.
 *
 * Dois motivos, escritos em momentos diferentes: a **distância** no fecho da
 * tarifa (`fare.distance.review_required`), e a **reserva falhada** na criação
 * (`review_flags`). Uma corrida pode ter os dois.
 */
type ReviewReasonFilter = 'all' | 'distance' | 'reservation' | 'flags'

/**
 * The value each filter looks for in `fare_review_reasons`. The server writes
 * the array on every completed ride that needs review, and `'any'` is always in
 * it, so "all" is one `array-contains` like the others.
 */
const REASON_VALUES: Record<ReviewReasonFilter, string> = {
  all: 'any',
  distance: 'distance',
  reservation: 'reservation',
  flags: 'flags'
}

const REASON_FILTERS: Array<{ key: ReviewReasonFilter; label: string }> = [
  { key: 'all', label: 'Todos os motivos' },
  { key: 'distance', label: 'Desvio de distância' },
  { key: 'reservation', label: 'Reservas falhadas' },
  /*
   * ⚠️ **As marcas do servidor, que até aqui não apareciam.** Sem este botão o
   * "Todas" contava corridas que nenhum dos outros filtros explicava — e o
   * comentário deste ficheiro já avisava desse erro: uma lista com um número
   * que não bate com as linhas.
   */
  { key: 'flags', label: 'Marcadas pelo servidor' }
]

export function FareReviewPage() {
  const confirm = useConfirm()
  const [onlyPending, setOnlyPending] = useState(true)
  const [reason, setReason] = useState<ReviewReasonFilter>('all')

  /*
   * The queue is a server query: completed rides, optionally only the ones not
   * yet reviewed, whose `fare_review_reasons` holds the chosen reason, newest
   * completion first. The server writes `fare_review_reasons` and
   * `fare_review_pending` on the ride when it closes it (and clears the
   * pending flag on review), so no page has to be sifted in memory and the
   * counts on the buttons are real totals.
   *
   * Both fields are absent from the lib's `RideEntity` type, hence the cast.
   */
  const { markFareReviewed } = useRidesActions()
  const queueFilters = (
    onlyPending
      ? { status: 'completed', fare_review_pending: true }
      : { status: 'completed' }
  ) as Partial<RideEntity>
  const list = useRidesList({
    filters: queueFilters,
    contains: { field: 'fare_review_reasons', value: REASON_VALUES[reason] },
    orderBy: 'completed_at'
  })
  const flagged = list.items
  const isLoadingRides = list.isLoading

  const allCount = useRidesCount(queueFilters, undefined, true, {
    field: 'fare_review_reasons',
    value: REASON_VALUES.all
  })
  const distanceCount = useRidesCount(queueFilters, undefined, true, {
    field: 'fare_review_reasons',
    value: REASON_VALUES.distance
  })
  const reservationCount = useRidesCount(queueFilters, undefined, true, {
    field: 'fare_review_reasons',
    value: REASON_VALUES.reservation
  })
  const flagsCount = useRidesCount(queueFilters, undefined, true, {
    field: 'fare_review_reasons',
    value: REASON_VALUES.flags
  })
  const counts = {
    all: allCount,
    distance: distanceCount,
    reservation: reservationCount,
    flags: flagsCount
  }

  /*
   * With lib 3.0.0 installed, `RideReviewFlag` carries all five values and the
   * comparison is typed again — the `as string` casts that stood here while
   * the panel was pinned to 2.11.0 (where the type had a single value) are
   * gone.
   *
   * The labels and the explanations stay `Record<string, string>` on purpose:
   * that is the §0AB rule, and it is what keeps a new flag in the lib from
   * being a major change for the panel.
   */
  const FORCED_CLOSE_FLAG: RideReviewFlag = 'force_completed'

  /*
   * The reason behind each forced close, read from the audit log
   * (`new_data.reason`).
   *
   * ⚠️ **Only for the rides that carry the flag**, and one read per ride: the
   * queue shows dozens of rows and the audit log is not read whole to find a
   * handful of reasons. `undefined` = not read yet; `null` = read and there
   * was none — and the screen **says so** instead of hiding the flag.
   */
  const [closeReasons, setCloseReasons] = useState<
    Record<string, string | null>
  >({})

  useEffect(() => {
    const forced = flagged
      .filter(r => (r.review_flags ?? []).includes(FORCED_CLOSE_FLAG))
      .map(r => r.id as string)
      .filter(id => !(id in closeReasons))

    if (forced.length === 0) return

    let alive = true
    void Promise.all(
      forced.map(async id => {
        try {
          const logs = await auditService.getByTarget(id)
          return [id, forcedCloseReason(logs)] as const
        } catch (error) {
          // Uma falha a ler a auditoria não pode tirar a corrida da fila.
          console.error('[fare-review] forced close reason', error)
          return [id, null] as const
        }
      })
    ).then(pairs => {
      if (!alive) return
      setCloseReasons(previous => ({
        ...previous,
        ...Object.fromEntries(pairs)
      }))
    })

    return () => {
      alive = false
    }
  }, [flagged, closeReasons])

  async function handleMarkReviewed(ride: RideEntity) {
    const answer = await confirm({
      title: `Marcar como revista a corrida de ${ride.user?.name || 'passageiro sem nome'}?`,
      description:
        'Não altera a tarifa. Regista apenas que a corrida foi vista, e por quem.',
      confirmLabel: 'Marcar como revista',
      reason: {
        label: 'Nota para o registo',
        hint: 'Opcional. O que concluiu da revisão.',
        placeholder: 'Ex.: distância confirmada com o motorista',
        minLength: 0
      }
    })

    if (!answer) return

    const note =
      typeof answer === 'object' ? answer.reason.trim() || undefined : undefined

    try {
      const result = await markFareReviewed.mutateAsync({
        id: ride.id as string,
        note
      })

      showToast(
        result.changed ? 'success' : 'info',
        result.changed ? 'Corrida marcada como revista.' : 'A corrida já estava marcada como revista.'
      )
    } catch (error) {
      /*
       * ⚠️ **`mapApiError`, not `error.message`.** Found by the independent
       * review of phase 4: this route's errors are `kind: 'technical'` (a
       * `ConflictError`), so they **carry no `user_message`** — and the
       * `message` is English diagnostics. The admin was reading "Ride rid-… is
       * not flagged for fare review". It is the same defect that put
       * "body/code Code must contain only A-Z…" on a passenger's screen, and
       * the reason the error contract landed in this batch.
       */
      showToast(
        'error',
        `Não foi possível marcar a revisão. ${mapApiError(error, 'Tente de novo dentro de instantes.')}`
      )
    }
  }

  return (
    <div className="w-full h-full flex flex-col gap-6">
      <PageHeader
        title="Revisão de tarifas"
        description="Corridas que o sistema marcou para confirmação humana. Marcar como revista não altera a tarifa: regista apenas quem reviu e quando."
        breadcrumbs={[{ label: 'Corridas' }, { label: 'Revisão de tarifas' }]}
      />
      <Section>
        <details className="group text-sm text-gray-600 dark:text-gray-300">
          <summary className="w-fit cursor-pointer rounded font-medium text-primary-300 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200 dark:text-primary-100">
            Saber mais
          </summary>
          <p className="mt-2 max-w-[70ch]">
            Entram aqui o <strong>desvio de distância</strong> no fecho da
            tarifa, a <strong>reserva de promoção que falhou</strong> na
            criação (o passageiro viu um preço e pagou outro) e qualquer{' '}
            <strong>marca do sistema</strong>: fecho forçado, fecho antecipado
            ou tarifa cobrada pela distância estimada. Cada uma vem explicada
            na linha da corrida.
          </p>
        </details>
        <div className="flex flex-row flex-wrap gap-2">
          {REASON_FILTERS.map(f => {
            const active = reason === f.key
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setReason(f.key)}
                className={`px-4 py-2 rounded-md text-sm font-semibold border transition-colors ${
                  active
                    ? 'bg-primary-500 text-white border-primary-500'
                    : 'bg-transparent text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800'
                }`}
              >
                {f.label}
                <span
                  className={`ml-2 text-xs ${active ? 'text-white/80' : 'text-gray-400'}`}
                >
                  <KpiValue
                    isLoading={counts[f.key].isLoading}
                    isError={counts[f.key].isError}
                    onRetry={() => void counts[f.key].refetch()}
                  >
                    {counts[f.key].data}
                  </KpiValue>
                </span>
              </button>
            )
          })}
        </div>

        <label className="flex flex-row items-center gap-2 text-sm text-gray-700 dark:text-gray-200">
          <input
            type="checkbox"
            checked={onlyPending}
            onChange={e => setOnlyPending(e.target.checked)}
            className="h-4 w-4"
          />
          Mostrar só as que ainda não foram revistas
        </label>
      </Section>

      {isLoadingRides ? (
        <Section>
          <div
            role="status"
            className="flex flex-col gap-3"
            aria-label="A carregar corridas"
          >
            {[0, 1, 2].map(i => (
              <div
                key={i}
                className="h-16 animate-pulse rounded bg-gray-200 dark:bg-gray-700"
              />
            ))}
          </div>
        </Section>
      ) : list.error ? (
        <Section>
          <EmptyState
            variant="error"
            title="Não foi possível ler a fila de revisão"
            description="Verifique a ligação e tente de novo."
            onRetry={() => void list.refetch()}
          />
        </Section>
      ) : flagged.length === 0 ? (
        <Section>
          <EmptyState
            variant="empty"
            title="Nenhuma corrida à espera de revisão"
            description="As corridas marcadas pelo sistema aparecem aqui."
          />
        </Section>
      ) : (
        <div className="w-full flex flex-col gap-6">
          {flagged.map(ride => {
            /*
             * ⚠️ A distância pode faltar, e a linha aparece na mesma.
             *
             * Era `if (!distance) return null` — razoável quando o único
             * motivo era o desvio de distância. Com as reservas falhadas, uma
             * corrida pode estar aqui sem nada de errado na distância (ou com
             * uma tarifa V1, que não tem o bloco). Devolver `null` fazia o
             * filtro contar a corrida e não a mostrar: uma lista com um número
             * que não bate com as linhas.
             */
            const distance = fareDistance(ride)
            const signed = distance ? signedDeviationPercent(distance) : null
            const completedAt = formatDateTimeFromFirestore(ride.completed_at)
            const comparison = compareQuotedToCharged(ride)
            const reviewed = !!ride.fare_reviewed_by

            const porDistancia = distance?.review_required === true
            // A marca do `onRideCreated`, o recuo para as corridas de antes
            // dela, ou o que os números dizem (cotação com desconto, fecho
            // sem nenhum).
            const reservaFalhada =
              failedReservation(ride) || !!comparison?.discountNotApplied

            return (
              <Section key={ride.id} className="gap-5">
                {/* Header: which ride, and why it is here */}
                <div className="flex flex-row flex-wrap justify-between items-start gap-4">
                  <div className="flex flex-col" title={`Código: ${ride.id}`}>
                    <span className="text-base font-semibold text-dark dark:text-light">
                      {ride.type ? RIDE_TYPE_LABELS[ride.type] : '—'}
                      {ride.vehicle_type
                        ? ` · ${VEHICLE_TYPE_LABELS[ride.vehicle_type]}`
                        : ''}
                    </span>
                    <span className="text-sm text-gray-600 dark:text-gray-300">
                      {ride.user?.name || 'Passageiro sem nome'} →{' '}
                      {ride.dropoff?.name || 'destino sem nome'}
                    </span>
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      {ride.driver?.name ?? 'Sem motorista'} · concluída a{' '}
                      {completedAt.date} às {completedAt.time}
                    </span>
                  </div>

                  {reviewed ? (
                    <BadgeSimple label="Revista" color="green" />
                  ) : (
                    <BadgeSimple label="Por revisar" color="orange" />
                  )}
                </div>

                {/* O motivo da distância, traduzido, com o que procurar */}
                {porDistancia && distance && (
                  <div className="p-4 rounded-md bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/50">
                    <div className="flex flex-row items-start gap-2">
                      <Info
                        size={16}
                        className="mt-0.5 text-amber-600 dark:text-amber-400 shrink-0"
                      />
                      <div className="flex flex-col gap-1">
                        <span className="text-sm font-semibold text-dark dark:text-light">
                          {distance.reason
                            ? TRACK_UNRELIABLE_REASON_LABELS[distance.reason]
                            : `Desvio de distância acima do limite (${distance.deviation_percent} %)`}
                        </span>
                        <span className="text-xs text-gray-600 dark:text-gray-300">
                          {distance.reason
                            ? TRACK_UNRELIABLE_REASON_HINTS[distance.reason]
                            : 'A distância do percurso gravado afastou-se muito da estimada na cotação. Cobrou-se a real.'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* As marcas do servidor, com o nome cru quando a etiqueta
                    ainda não existe: uma marca nova aparece, não desaparece */}
                {(ride.review_flags ?? []).length > 0 && (
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-row flex-wrap gap-2">
                      {(ride.review_flags ?? []).map(flag => (
                        <BadgeSimple
                          key={flag}
                          label={reviewFlagLabel(flag)}
                          color="orange"
                        />
                      ))}
                    </div>

                    {/*
                      O que cada marca quer dizer.

                      ⚠️ **A etiqueta sozinha não serve a quem revê.** "Cobrada
                      pela distância estimada" diz o quê e não diz o que fazer:
                      a tarifa está errada, ou está certa e só não foi medida?
                      São conversas diferentes com o passageiro, e essa
                      diferença vivia no HANDOFF — que o operador não lê.
                    */}
                    <ul className="flex flex-col gap-1.5 rounded-lg bg-gray-50 p-3 dark:bg-gray-900/40">
                      {(ride.review_flags ?? []).map(flag => {
                        const explanation = reviewFlagExplanation(flag)
                        const isForcedClose = flag === FORCED_CLOSE_FLAG
                        const reason = isForcedClose
                          ? closeReasons[ride.id as string]
                          : undefined
                        return (
                          <li
                            key={`exp-${flag}`}
                            className="text-xs text-gray-600 dark:text-gray-300"
                          >
                            <span className="font-medium text-gray-800 dark:text-gray-100">
                              {reviewFlagLabel(flag)}:
                            </span>{' '}
                            {explanation
                              ? stripMarkdown(explanation)
                              : 'Marca nova, ainda sem explicação escrita neste painel.'}
                            {isForcedClose && (
                              <span className="mt-1 block">
                                <span className="font-medium text-gray-800 dark:text-gray-100">
                                  Motivo:
                                </span>{' '}
                                {reason === undefined
                                  ? 'a ler a auditoria…'
                                  : (reason ?? 'sem motivo registado na auditoria.')}
                              </span>
                            )}
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                )}

                {/* A promoção que não pegou — antes dos números, porque é
                    ela que os explica */}
                {reservaFalhada && (
                  <ReservationFailedNotice comparison={comparison} />
                )}

                {/* As distâncias, quando a tarifa as traz */}
                {distance && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Figure
                      label="Distância estimada"
                      value={`${distance.estimated_km.toFixed(1)} km`}
                      hint="da cotação"
                    />
                    <Figure
                      label="Distância real"
                      value={
                        distance.tracked_km === null
                          ? 'sem percurso gravado'
                          : `${distance.tracked_km.toFixed(1)} km`
                      }
                      hint={
                        signed === null
                          ? undefined
                          : `${signed > 0 ? '+' : ''}${signed} % face à estimada`
                      }
                      emphasis={signed !== null && Math.abs(signed) >= 40}
                    />
                  </div>
                )}

                {/* Os três números de cada lado */}
                {comparison && <FareBreakdown comparison={comparison} />}

                {distance && (
                  <div className="grid gap-2 sm:grid-cols-2 text-xs text-gray-600 dark:text-gray-300">
                    <span>
                      <strong>Cobrou-se:</strong>{' '}
                      {FARE_DISTANCE_SOURCE_LABELS[distance.source]} (
                      {distance.used_km.toFixed(1)} km)
                    </span>
                    {distance.end_reference && (
                      <span>
                        <strong>Fim medido contra:</strong>{' '}
                        {TRACK_END_REFERENCE_LABELS[distance.end_reference]}
                      </span>
                    )}
                  </div>
                )}

                {/* O percurso, com os descartados a outra cor */}
                <FareReviewMap ride={ride} />

                <div className="flex flex-row flex-wrap items-center justify-between gap-3 pt-2 border-t border-gray-200 dark:border-gray-700">
                  {reviewed ? (
                    <span className="flex items-center gap-2 text-sm text-green-700 dark:text-green-400">
                      <CheckCircle2 size={16} aria-hidden="true" />
                      <span>
                        Revista por{' '}
                        <PersonName
                          collection="admins"
                          id={ride.fare_reviewed_by}
                        />
                        {ride.fare_reviewed_at
                          ? ` a ${formatDateTimeFromFirestore(ride.fare_reviewed_at).date}`
                          : ''}
                      </span>
                    </span>
                  ) : (
                    <>
                      <span className="text-xs text-gray-500 dark:text-gray-400">
                        Marcar não altera a tarifa nem o que o motorista
                        recebeu.
                      </span>
                      <Button
                        icon={<CheckCircle2 size={16} aria-hidden="true" />}
                        onClick={() => handleMarkReviewed(ride)}
                        loading={markFareReviewed.isPending}
                      >
                        Marcar como revista
                      </Button>
                    </>
                  )}
                </div>
              </Section>
            )
          })}
        </div>
      )}

      {!isLoadingRides && (
        <ListFooter
          count={counts[reason].data}
          searching={false}
          hasMore={!!list.hasNextPage}
          loadingMore={list.isFetchingNextPage}
          onLoadMore={() => list.fetchNextPage()}
        />
      )}
    </div>
  )
}

/**
 * O cotado contra o cobrado, nos três números.
 *
 * O ecrã comparava só os totais. Desde as functions 1.4.0 os dois são
 * depois do desconto e a comparação está certa — **excepto numa reserva
 * falhada**, em que a cotação mostrou desconto e o fecho não aplicou nenhum:
 * a diferença aparecia como desvio de tarifa sem o ser.
 *
 * O destaque está no **bruto**, que é o que o motor produziu e não se mexe
 * com a promoção ter pegado: é essa a linha que diz se a tarifa se desviou.
 */
function FareBreakdown({ comparison }: { comparison: FareComparison }) {
  const { quoted, charged, grossDelta, discountNotApplied } = comparison

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <MoneyColumn
        title="Valor cotado"
        subtitle="estimativa mostrada ao passageiro"
        side={quoted}
      />
      <MoneyColumn
        title="Valor cobrado"
        subtitle="fechado pelo servidor"
        side={charged}
        // Um desvio no bruto é um desvio de tarifa. Um desconto que não pegou
        // não é, e tem o seu próprio aviso em cima.
        grossDelta={grossDelta}
        discountMissing={discountNotApplied}
      />
    </div>
  )
}

function MoneyColumn({
  title,
  subtitle,
  side,
  grossDelta,
  discountMissing
}: {
  title: string
  subtitle: string
  side: { gross: number; discount: number; total: number } | null
  grossDelta?: number | null
  discountMissing?: boolean
}) {
  if (!side) {
    return (
      <div className="flex flex-col gap-1 p-4 rounded-md bg-gray-50 dark:bg-gray-800">
        <span className="text-xs text-gray-500 dark:text-gray-400">
          {title}
        </span>
        <span className="text-lg font-bold text-dark dark:text-light">—</span>
        <span className="text-xs text-gray-500 dark:text-gray-400">
          sem estimativa gravada
        </span>
      </div>
    )
  }

  const desvioBruto =
    grossDelta === null || grossDelta === undefined || grossDelta === 0
      ? null
      : `${grossDelta > 0 ? '+' : '−'}${formatKwanza(Math.abs(grossDelta))}`

  return (
    <div className="flex flex-col gap-2 p-4 rounded-md bg-gray-50 dark:bg-gray-800">
      <div className="flex flex-col">
        <span className="text-xs text-gray-500 dark:text-gray-400">
          {title}
        </span>
        <span className="text-[10px] text-gray-400 dark:text-gray-500">
          {subtitle}
        </span>
      </div>

      <dl className="flex flex-col gap-1 text-sm">
        <div className="flex flex-row justify-between">
          <dt className="text-gray-600 dark:text-gray-300">Bruto</dt>
          <dd
            className={`font-mono ${
              desvioBruto
                ? 'font-bold text-amber-600 dark:text-amber-400'
                : 'text-dark dark:text-light'
            }`}
          >
            {formatKwanza(side.gross)}
          </dd>
        </div>

        <div className="flex flex-row justify-between">
          <dt className="text-gray-600 dark:text-gray-300">Desconto</dt>
          <dd
            className={`font-mono ${
              discountMissing
                ? 'font-bold text-amber-600 dark:text-amber-400'
                : side.discount > 0
                  ? 'text-green-700 dark:text-green-400'
                  : 'text-gray-400 dark:text-gray-500'
            }`}
          >
            {side.discount > 0 ? `−${formatKwanza(side.discount)}` : '—'}
          </dd>
        </div>

        <div className="flex flex-row justify-between pt-1 border-t border-gray-200 dark:border-gray-700">
          <dt className="font-semibold text-dark dark:text-light">Total</dt>
          <dd className="font-mono font-bold text-dark dark:text-light">
            {formatKwanza(side.total)}
          </dd>
        </div>
      </dl>

      {desvioBruto && (
        <span className="text-xs text-amber-700 dark:text-amber-400">
          {desvioBruto} no bruto face ao cotado
        </span>
      )}
    </div>
  )
}

/**
 * A reserva falhada, dita pelo nome.
 *
 * O desconto saiu entre cotar e criar a corrida: a promoção esgotou-se, o
 * `apply` não reservou, e a corrida nasceu com o preço cheio. O cliente viu
 * um número e pagou outro — e isto **não é um desvio de tarifa**, que era o
 * que o ecrã dizia antes.
 */
function ReservationFailedNotice({
  comparison
}: {
  comparison: FareComparison | null
}) {
  const perdido = comparison?.quoted?.discount ?? 0
  // `=== 0` e não `!grossDelta`: `null` é "não há cotação para comparar", e
  // isso não é o mesmo que "o bruto bate".
  const brutoBate = comparison?.grossDelta === 0

  return (
    <div className="p-4 rounded-md bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800/50">
      <div className="flex flex-row items-start gap-2">
        <TicketPercent
          size={16}
          className="mt-0.5 text-purple-600 dark:text-purple-400 shrink-0"
        />
        <div className="flex flex-col gap-1">
          <span className="text-sm font-semibold text-dark dark:text-light">
            A promoção não pegou — reserva falhada
          </span>
          <span className="text-xs text-gray-600 dark:text-gray-300">
            {perdido > 0 ? (
              <>
                A cotação mostrou <strong>{formatKwanza(perdido)}</strong> de
                desconto e o fecho não aplicou nenhum: o código esgotou-se
                entre a cotação e a criação da corrida.{' '}
              </>
            ) : (
              <>
                A corrida tem código promocional, mas o desconto não ficou
                reservado.{' '}
              </>
            )}
            {brutoBate
              ? 'Não é um desvio de tarifa — o bruto bate com o cotado.'
              : 'Confirmar também o bruto: há diferença para além do desconto.'}{' '}
          </span>
        </div>
      </div>
    </div>
  )
}

function Figure({
  label,
  value,
  hint,
  emphasis
}: {
  label: string
  value: string
  hint?: string
  emphasis?: boolean
}) {
  return (
    <div className="flex flex-col gap-1 p-3 rounded-md bg-gray-50 dark:bg-gray-800">
      <span className="text-xs text-gray-500 dark:text-gray-400">{label}</span>
      <span
        className={`text-lg font-bold ${
          emphasis
            ? 'text-amber-600 dark:text-amber-400'
            : 'text-dark dark:text-light'
        }`}
      >
        {value}
      </span>
      {hint && (
        <span className="text-xs text-gray-500 dark:text-gray-400">{hint}</span>
      )}
    </div>
  )
}
