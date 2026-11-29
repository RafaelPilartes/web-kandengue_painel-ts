import { useEffect, useMemo, useState } from 'react'
import type { ChartOptions } from 'chart.js'
import { formatAmount, formatKwanza } from '@/utils/number'

/** The panel's theme lives as a `dark` class on the body (see `useColorMode`). */
const isDarkNow = () =>
  typeof document !== 'undefined' && document.body.classList.contains('dark')

/** Follows the body's `dark` class, so a chart redraws when the theme flips. */
function useIsDark() {
  const [dark, setDark] = useState(isDarkNow)
  useEffect(() => {
    const observer = new MutationObserver(() => setDark(isDarkNow()))
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ['class']
    })
    return () => observer.disconnect()
  }, [])
  return dark
}

export type ChartUnit = 'rides' | 'kz'

const unitText = (unit: ChartUnit, value: number) =>
  unit === 'kz'
    ? formatKwanza(value)
    : `${formatAmount(value, { decimals: 0 })} ${value === 1 ? 'corrida' : 'corridas'}`

/**
 * Options shared by the panel's charts: text and grid colours that read on the
 * light and the dark surface, and tooltips and axes that carry the unit in
 * Portuguese ("12 corridas", "4 136 Kz"). `pie` drops the axes.
 */
export function useChartOptions(
  unit: ChartUnit,
  {
    legend = false,
    pie = false
  }: { legend?: boolean; pie?: boolean } = {}
): ChartOptions<'bar' | 'line' | 'pie'> {
  const dark = useIsDark()
  return useMemo(() => {
    const text = dark ? '#d1d5db' : '#4b5563'
    const grid = dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'
    const value = (raw: unknown) => unitText(unit, Number(raw))
    return {
      responsive: true,
      plugins: {
        legend: { display: legend, labels: { color: text } },
        tooltip: {
          callbacks: {
            label: ctx => {
              // The ride count carries its own unit and, on the pie, the title
              // already names the status: the value alone is enough.
              if (unit === 'rides') return value(ctx.raw)
              const label = ctx.dataset.label ?? ctx.label
              return `${label ? `${label}: ` : ''}${value(ctx.raw)}`
            }
          }
        }
      },
      ...(pie
        ? {}
        : {
            scales: {
              x: { ticks: { color: text }, grid: { display: false } },
              y: {
                beginAtZero: true,
                ticks: {
                  color: text,
                  callback: (v: string | number) =>
                    unit === 'kz'
                      ? formatKwanza(Number(v))
                      : formatAmount(Number(v), { decimals: 0 })
                },
                grid: { color: grid }
              }
            }
          })
    } as ChartOptions<'bar' | 'line' | 'pie'>
  }, [dark, unit, legend, pie])
}
