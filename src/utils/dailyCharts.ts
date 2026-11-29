import { RIDE_TYPES, type RideType } from '@rafaelpilartes/kandengue-shared/enums'
import { RIDE_TYPE_LABELS } from '@rafaelpilartes/kandengue-shared/constants'
import { monthKeyLabel, monthKeysBetween } from './dailyMetrics'

/** One value per month of the range — a month with no days is 0, not a gap. */
export function monthSeries(
  totals: Record<string, number>,
  fromDay: string,
  toDay: string
): { keys: string[]; labels: string[]; values: number[] } {
  const keys = monthKeysBetween(fromDay, toDay)
  return {
    keys,
    labels: keys.map(monthKeyLabel),
    values: keys.map(k => totals[k] ?? 0)
  }
}

/** Bar chart data: completed rides per service, with the lib's labels. */
export function rideTypeChartData(
  totals: Record<RideType, number>,
  types: readonly RideType[] = RIDE_TYPES
) {
  return {
    labels: types.map(t => RIDE_TYPE_LABELS[t]),
    datasets: [
      {
        label: 'Corridas concluídas',
        data: types.map(t => totals[t] ?? 0),
        backgroundColor: ['#2563EB', '#F59E0B', '#EF4444']
      }
    ]
  }
}
