import { AlertTriangle, ArrowRight } from 'lucide-react'
import { formatKwanza } from '@/utils/number'
import type { DiffRow, RideEffect } from '@/utils/pricingProfileForm'
import { cn } from '@/lib/tailwind-merge'

const signed = (percent: number) =>
  `${percent > 0 ? '+' : '−'}${Math.abs(Math.round(percent))} %`

function Delta({ percent }: { percent: number | null }) {
  if (percent === null || Math.round(percent) === 0) return null
  return (
    <span
      className={cn(
        'whitespace-nowrap text-xs font-semibold',
        percent > 0
          ? 'text-amber-700 dark:text-amber-400'
          : 'text-sky-700 dark:text-sky-300'
      )}
    >
      {signed(percent)}
    </span>
  )
}

/** The body of the review dialog: what changes, and what it does to three rides. */
export function ProfileReview({
  serviceName,
  isNew,
  rows,
  effects,
  bigChange,
  needsReviewActivation,
  needsReview = false
}: {
  serviceName: string
  isNew: boolean
  rows: DiffRow[]
  effects: RideEffect[]
  /** A typical ride (or a price) moved by more than 50 %. */
  bigChange: boolean
  /** The profile carries unreviewed prices and is being turned on. */
  needsReviewActivation: boolean
  /** The saved profile carries the "prices to review" mark. */
  needsReview?: boolean
}) {
  return (
    <div className="flex flex-col gap-5 text-sm text-gray-700 dark:text-gray-200">
      {needsReviewActivation && (
        <div className="flex items-start gap-2 rounded-lg border border-orange-200 bg-orange-50 p-3 dark:border-orange-800/50 dark:bg-orange-900/20">
          <AlertTriangle
            size={16}
            className="mt-0.5 shrink-0 text-orange-600 dark:text-orange-400"
            aria-hidden="true"
          />
          <p className="text-xs text-orange-900 dark:text-orange-200">
            <strong>Preços por rever.</strong> Este perfil foi criado
            automaticamente com os valores de Luanda e ninguém os confirmou para
            esta província. Ao activar, estes preços passam a ser os que os
            passageiros vêem — <strong>de imediato</strong>.
          </p>
        </div>
      )}

      {isNew ? (
        <p>
          Vai criar o perfil <strong>{serviceName}</strong>.
        </p>
      ) : rows.length > 0 ? (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-dark dark:text-light">
            O que muda
          </h3>
          <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200 dark:divide-gray-700 dark:border-gray-700">
            {rows.map(row => (
              <li key={row.key} className="flex flex-col gap-1 px-3 py-2">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <span
                    className={cn(
                      'font-medium',
                      row.tone === 'danger' &&
                        'text-primary-300 dark:text-primary-100'
                    )}
                  >
                    {row.label}
                  </span>
                  <span className="flex items-center gap-2 tabular-nums">
                    <span className="text-gray-500 dark:text-gray-400">
                      {row.before}
                    </span>
                    <ArrowRight size={14} aria-hidden="true" className="text-gray-400" />
                    <strong className="text-dark dark:text-light">{row.after}</strong>
                    <Delta percent={row.percent} />
                  </span>
                </div>
                {row.tone === 'danger' && (
                  <span className="text-xs text-primary-300 dark:text-primary-100">
                    Deixa de haver {serviceName}.
                  </span>
                )}
                {row.suspicious && (
                  <span className="text-xs text-amber-800 dark:text-amber-300">
                    Confirme o valor: mudou mais de 50 %.
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : needsReview ? (
        <p>
          Sem alterações de preço: grava a confirmação e tira a marca «Preços
          por rever».
        </p>
      ) : null}

      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold text-dark dark:text-light">
          O efeito em três corridas
        </h3>
        <p className="text-xs text-gray-500 dark:text-gray-400">
          Sem acréscimos nem promoções.
        </p>
        <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-100 text-xs uppercase text-gray-600 dark:bg-gray-700/50 dark:text-gray-300">
              <tr>
                <th scope="col" className="px-3 py-2">Corrida</th>
                {!isNew && <th scope="col" className="px-3 py-2 text-right">Antes</th>}
                <th scope="col" className="px-3 py-2 text-right">Depois</th>
                <th scope="col" className="px-3 py-2 text-right">Motorista</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {effects.map(effect => (
                <tr key={effect.key}>
                  <td className="px-3 py-2">{effect.label}</td>
                  {!isNew && (
                    <td className="px-3 py-2 text-right tabular-nums text-gray-500 dark:text-gray-400">
                      {effect.before === null ? 'Sem serviço' : formatKwanza(effect.before)}
                    </td>
                  )}
                  <td className="px-3 py-2 text-right tabular-nums">
                    <strong className="text-dark dark:text-light">
                      {effect.after === null ? '—' : formatKwanza(effect.after)}
                    </strong>{' '}
                    <Delta percent={effect.percent} />
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {effect.driverAfter === null ? '—' : formatKwanza(effect.driverAfter)}
                    {effect.driverBefore !== null &&
                      effect.driverAfter !== null &&
                      effect.driverBefore !== effect.driverAfter && (
                        <span className="block text-xs text-gray-500 dark:text-gray-400">
                          antes {formatKwanza(effect.driverBefore)}
                        </span>
                      )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {bigChange && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800/50 dark:bg-amber-900/20 dark:text-amber-200"
        >
          <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          <p>
            <strong>Uma corrida típica muda mais de 50 %.</strong> Confirme que
            não há um zero a mais ou a menos antes de gravar.
          </p>
        </div>
      )}

      <p className="text-xs text-gray-500 dark:text-gray-400">
        Os passageiros passam a ver estes preços na próxima cotação. As corridas
        já cotadas mantêm o preço antigo.
      </p>
    </div>
  )
}
