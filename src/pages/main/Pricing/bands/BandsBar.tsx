import { AlertTriangle } from 'lucide-react'
import type { RateBandInterface } from '@rafaelpilartes/kandengue-shared/interfaces'
import {
  bandCoverage,
  bandTitle,
  coverageProblems,
  minutesToClock,
  type CoverageSegment
} from '@/utils/pricingProfileForm'
import { cn } from '@/lib/tailwind-merge'

/** One colour per band, reused by its card so the bar and the cards match. */
export const BAND_COLORS = [
  { bar: 'bg-sky-500', dot: 'bg-sky-500', text: 'text-white' },
  { bar: 'bg-amber-500', dot: 'bg-amber-500', text: 'text-gray-900' },
  { bar: 'bg-emerald-600', dot: 'bg-emerald-600', text: 'text-white' },
  { bar: 'bg-violet-500', dot: 'bg-violet-500', text: 'text-white' },
  { bar: 'bg-pink-500', dot: 'bg-pink-500', text: 'text-white' },
  { bar: 'bg-teal-500', dot: 'bg-teal-500', text: 'text-white' }
] as const

export const bandColor = (index: number) => BAND_COLORS[index % BAND_COLORS.length]!

const GAP_STRIPES =
  'repeating-linear-gradient(135deg, rgba(255,255,255,0.7) 0 4px, transparent 4px 9px)'
const OVERLAP_STRIPES =
  'repeating-linear-gradient(135deg, rgba(0,0,0,0.28) 0 4px, transparent 4px 9px)'

const range = (s: CoverageSegment) => `${minutesToClock(s.start)}–${minutesToClock(s.end % 1440)}`

function describe(bands: RateBandInterface[], s: CoverageSegment): string {
  if (s.kind === 'gap') return `${range(s)}: sem faixa`
  const names = s.bands.map(i => bandTitle(bands, i)).join(' e ')
  return s.kind === 'overlap' ? `${range(s)}: sobreposição (${names})` : `${range(s)}: ${names}`
}

/**
 * The 24 h bar: each band a coloured stretch with its hours, a band that
 * crosses midnight as two stretches, and red striped stretches where bands
 * overlap or an hour has none.
 */
export function BandsBar({ bands }: { bands: RateBandInterface[] }) {
  const segments = bandCoverage(bands)
  const { gaps, overlaps } = coverageProblems(bands)
  const join = (list: CoverageSegment[]) => list.map(range).join(', ')

  return (
    <div className="flex flex-col gap-2">
      <div
        role="img"
        aria-label={`Cobertura das 24 horas: ${segments.map(s => describe(bands, s)).join('; ')}`}
        className="flex h-10 w-full overflow-hidden rounded-lg border border-gray-200 dark:border-gray-700"
      >
        {segments.map(s => {
          const width = ((s.end - s.start) / 1440) * 100
          const first = s.bands[0]
          const color = first !== undefined ? bandColor(first) : null
          return (
            <div
              key={`${s.start}-${s.bands.join('.')}`}
              title={describe(bands, s)}
              style={{
                width: `${width}%`,
                ...(s.kind === 'band'
                  ? {}
                  : { backgroundImage: s.kind === 'gap' ? GAP_STRIPES : OVERLAP_STRIPES })
              }}
              className={cn(
                'flex min-w-0 items-center justify-center overflow-hidden px-1 text-[11px] font-semibold',
                s.kind === 'band' && color && [color.bar, color.text],
                s.kind === 'gap' && 'bg-red-200 text-red-900 dark:bg-red-900/60 dark:text-red-100',
                s.kind === 'overlap' && 'bg-red-600 text-white'
              )}
            >
              {width >= 9 && (
                <span className="truncate">
                  {s.kind === 'gap'
                    ? 'Sem faixa'
                    : s.kind === 'overlap'
                      ? 'Sobrepõe-se'
                      : bandTitle(bands, first!)}
                </span>
              )}
            </div>
          )
        })}
      </div>
      <div
        aria-hidden="true"
        className="relative h-4 text-[11px] tabular-nums text-gray-500 dark:text-gray-400"
      >
        {[0, 6, 12, 18, 24].map(h => (
          <span
            key={h}
            className={cn(
              'absolute',
              h === 0 && 'left-0',
              h === 24 && 'right-0',
              h !== 0 && h !== 24 && '-translate-x-1/2'
            )}
            style={h === 0 || h === 24 ? undefined : { left: `${(h / 24) * 100}%` }}
          >
            {String(h).padStart(2, '0')}:00
          </span>
        ))}
      </div>
      {(gaps.length > 0 || overlaps.length > 0) && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md bg-red-50 p-3 text-sm text-red-900 dark:bg-red-900/20 dark:text-red-200"
        >
          <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          <div className="flex flex-col gap-1">
            {gaps.length > 0 && (
              <p>
                Sem faixa entre {join(gaps)}. Cada hora do dia precisa de uma faixa.
              </p>
            )}
            {overlaps.length > 0 && (
              <p>
                Duas faixas cobrem as mesmas horas ({join(overlaps)}). As faixas não se
                podem sobrepor.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
