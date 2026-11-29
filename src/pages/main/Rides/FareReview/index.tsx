import { useEffect, useState } from 'react'

import { BadgeSimple } from '@/components/badge/BadgeSimple'
import { PageHeader } from '@/components/ui/page-header'
import { Section } from '@/components/ui/panel'
import { EmptyState } from '@/components/ui/empty-state'
import { DataRow, DataTable } from '@/components/list/DataTable'
import type { DataTableColumn } from '@/components/list/DataTable'
import { useAdminStore } from '@/stores/userStore'
import { useConfirm } from '@/hooks/useConfirm'
import { showToast } from '@/utils/toasts'
import { FareReviewDetail } from './FareReviewDetail'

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
  reviewFlagLabel,
  fareDistance,
  signedDeviationPercent
} from '@/helpers/fareReview'
import type { RideReviewFlag } from '@rafaelpilartes/kandengue-shared/types'
import { mapApiError } from '@/helpers/apiError'
import { auditService } from '@/observability/audit'
import { formatDateTimeFromFirestore } from '@/utils/date'
import { formatKwanza } from '@/utils/number'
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

const columns: DataTableColumn[] = [
  { key: 'ride', header: 'Corrida', width: 'min-w-[16rem]', mobile: 'title' },
  { key: 'reasons', header: 'Motivos', width: 'min-w-[12rem]', mobile: 'meta' },
  { key: 'amounts', header: 'Cotado → Cobrado', width: 'min-w-[11rem]', mobile: 'meta', mobileLabel: true },
  { key: 'completedAt', header: 'Concluída em', width: 'min-w-[8rem]', mobile: 'meta' },
  { key: 'state', header: 'Estado', width: 'min-w-[7rem]', mobile: 'meta' }
]

function FareReviewRow({
  ride,
  onOpen
}: {
  ride: RideEntity
  onOpen: () => void
}) {
  const distance = fareDistance(ride)
  const signed = distance ? signedDeviationPercent(distance) : null
  const completedAt = formatDateTimeFromFirestore(ride.completed_at)
  const comparison = compareQuotedToCharged(ride)
  const reviewed = !!ride.fare_reviewed_by
  const byDistance = distance?.review_required === true
  const reservationFailed =
    failedReservation(ride) || !!comparison?.discountNotApplied
  // The failed-reservation chip already says it: skip the server flag twin.
  const flags = (ride.review_flags ?? []).filter(
    flag => !(reservationFailed && flag === 'promotion_reservation_failed')
  )
  const name = ride.user?.name || 'Passageiro sem nome'

  return (
    <DataRow onOpen={onOpen} label={`Abrir a revisão da corrida de ${name}`}>
      <td className="px-3 py-3">
        <div className="flex min-w-0 flex-col" title={`Código: ${ride.id}`}>
          <span className="text-sm font-semibold text-dark dark:text-light">
            {ride.type ? RIDE_TYPE_LABELS[ride.type] : '—'}
            {ride.vehicle_type ? ` · ${VEHICLE_TYPE_LABELS[ride.vehicle_type]}` : ''}
          </span>
          <span className="text-xs text-gray-500 dark:text-gray-400">
            {name} → {ride.dropoff?.name || 'destino sem nome'}
          </span>
        </div>
      </td>
      <td className="px-3 py-3">
        <div className="flex flex-row flex-wrap gap-1.5">
          {byDistance && <BadgeSimple label="Desvio de distância" color="orange" />}
          {reservationFailed && <BadgeSimple label="Reserva falhada" color="orange" />}
          {flags.map(flag => (
            <BadgeSimple key={flag} label={reviewFlagLabel(flag)} color="orange" />
          ))}
          {!byDistance && !reservationFailed && flags.length === 0 && '—'}
        </div>
      </td>
      <td className="px-3 py-3">
        <div className="flex flex-col">
          <span className="font-mono text-sm text-dark dark:text-light">
            {comparison?.quoted ? formatKwanza(comparison.quoted.total) : '—'} →{' '}
            {comparison ? formatKwanza(comparison.charged.total) : '—'}
          </span>
          {signed !== null && (
            <span
              className={`text-xs ${
                Math.abs(signed) >= 40
                  ? 'font-semibold text-red-600 dark:text-red-400'
                  : 'text-gray-500 dark:text-gray-400'
              }`}
            >
              {signed > 0 ? '+' : ''}
              {signed} % de distância
            </span>
          )}
        </div>
      </td>
      <td className="px-3 py-3">
        {completedAt.date} às {completedAt.time}
      </td>
      <td className="px-3 py-3">
        {reviewed ? (
          <BadgeSimple label="Revista" color="green" />
        ) : (
          <BadgeSimple label="Por revisar" color="orange" />
        )}
      </td>
    </DataRow>
  )
}

export function FareReviewPage() {
  const confirm = useConfirm()
  const [onlyPending, setOnlyPending] = useState(true)
  const [reason, setReason] = useState<ReviewReasonFilter>('all')
  const adminId = useAdminStore(s => s.currentAdminData?.id)
  // The ride open in the drawer, kept as a snapshot: marking it reviewed
  // removes it from the "only pending" query, and the drawer must still show it.
  const [selected, setSelected] = useState<RideEntity | null>(null)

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
  const open = selected
    ? (flagged.find(r => r.id === selected.id)?.fare_reviewed_by
        ? flagged.find(r => r.id === selected.id)!
        : selected)
    : null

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
      // Show "Revista por …" right away, before the refetch lands.
      setSelected(prev =>
        prev && prev.id === ride.id && adminId
          ? { ...prev, fare_reviewed_by: adminId }
          : prev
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
            no detalhe da corrida.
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
        <Section>
          <DataTable
            columns={columns}
            caption="Corridas à espera de revisão de tarifa"
            state={{
              isLoading: false,
              isError: false,
              isEmpty: false
            }}
            empty={{ title: 'Nenhuma corrida à espera de revisão' }}
          >
            {flagged.map(ride => (
              <FareReviewRow
                key={ride.id}
                ride={ride}
                onOpen={() => setSelected(ride)}
              />
            ))}
          </DataTable>
        </Section>
      )}

      {open && (
        <FareReviewDetail
          ride={open}
          closeReason={closeReasons[open.id as string]}
          onMarkReviewed={handleMarkReviewed}
          isMarking={markFareReviewed.isPending}
          onClose={() => setSelected(null)}
        />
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

