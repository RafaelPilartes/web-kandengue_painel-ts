import { CheckCircle2, Info, TicketPercent } from 'lucide-react'

import { AppModal } from '@/components/modal/AppModal'
import { BadgeSimple } from '@/components/badge/BadgeSimple'
import { PersonName } from '@/components/ui/entity-name'
import { Button } from '@/components/ui/button'
import { FareReviewMap } from './FareReviewMap'
import type { RideEntity } from '@/core/entities/Ride'
import {
  compareQuotedToCharged,
  failedReservation,
  reviewFlagExplanation,
  reviewFlagLabel,
  fareDistance,
  signedDeviationPercent
} from '@/helpers/fareReview'
import type { FareComparison } from '@/helpers/fareReview'
import type { RideReviewFlag } from '@rafaelpilartes/kandengue-shared/types'
import { stripMarkdown } from '@/helpers/apiError'
import { formatDateTimeFromFirestore } from '@/utils/date'
import { formatKwanza } from '@/utils/number'
import {
  FARE_DISTANCE_SOURCE_LABELS,
  RIDE_TYPE_LABELS,
  TRACK_END_REFERENCE_LABELS,
  TRACK_UNRELIABLE_REASON_HINTS,
  TRACK_UNRELIABLE_REASON_LABELS,
  VEHICLE_TYPE_LABELS
} from '@rafaelpilartes/kandengue-shared/constants'

const FORCED_CLOSE_FLAG: RideReviewFlag = 'force_completed'

/**
 * The full content of one ride in the fare-review queue, in a drawer. The list
 * shows the summary; everything the reviewer needs to decide is here, and the
 * map only mounts while the drawer is open.
 *
 * `closeReason`: `undefined` = audit not read yet, `null` = read and none.
 */
export function FareReviewDetail({
  ride,
  closeReason,
  onMarkReviewed,
  isMarking,
  onClose
}: {
  ride: RideEntity
  closeReason: string | null | undefined
  onMarkReviewed: (ride: RideEntity) => void
  isMarking: boolean
  onClose: () => void
}) {
  const distance = fareDistance(ride)
  const signed = distance ? signedDeviationPercent(distance) : null
  const completedAt = formatDateTimeFromFirestore(ride.completed_at)
  const comparison = compareQuotedToCharged(ride)
  const reviewed = !!ride.fare_reviewed_by

  const porDistancia = distance?.review_required === true
  const reservaFalhada =
    failedReservation(ride) || !!comparison?.discountNotApplied

  return (
    <AppModal
      isOpen
      onClose={onClose}
      variant="drawer"
      size="lg"
      title="Revisão da corrida"
      footer={
        reviewed ? (
          <span className="flex items-center gap-2 text-sm text-green-700 dark:text-green-400">
            <CheckCircle2 size={16} aria-hidden="true" />
            <span>
              Revista por{' '}
              <PersonName collection="admins" id={ride.fare_reviewed_by} />
              {ride.fare_reviewed_at
                ? ` a ${formatDateTimeFromFirestore(ride.fare_reviewed_at).date}`
                : ''}
            </span>
          </span>
        ) : (
          <>
            <span className="mr-auto text-xs text-gray-500 dark:text-gray-400">
              Marcar não altera a tarifa nem o que o motorista recebeu.
            </span>
            <Button
              icon={<CheckCircle2 size={16} aria-hidden="true" />}
              onClick={() => onMarkReviewed(ride)}
              loading={isMarking}
            >
              Marcar como revista
            </Button>
          </>
        )
      }
    >
      <div className="flex flex-col gap-5">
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
                const reason = isForcedClose ? closeReason : undefined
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
        {/* O percurso, com os descartados a outra cor */}
        <FareReviewMap ride={ride} />
      </div>
    </AppModal>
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
