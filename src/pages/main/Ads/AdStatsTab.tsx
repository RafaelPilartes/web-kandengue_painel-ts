import { useMemo, useState } from 'react'
import { Bar } from 'react-chartjs-2'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend
} from 'chart.js'
import {
  CheckCircle2,
  Download,
  Eye,
  MousePointerClick,
  Percent,
  Zap
} from 'lucide-react'
import { adRate } from '@rafaelpilartes/kandengue-shared/functions'
import type { AdEntity } from '@/core/entities/Ad'
import { DataTable, type DataTableColumn } from '@/components/list/DataTable'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/field'
import { Section } from '@/components/ui/panel'
import { Segmented } from '@/components/ui/segmented'
import { StatCard } from '@/components/ui/stat-card'
import { downloadSheet } from '@/utils/exportWorkbook'
import { showToast } from '@/utils/toasts'
import { luandaToday, useAdStats } from '@/viewModels/AdViewModel'
import { formatCount, formatRate } from './adFormat'
import {
  NOTE_VIEWS_PER_DAY,
  STATS_MAX_DAYS,
  buildExportRows,
  defaultStatsRange,
  exportFilename,
  exportPeriod,
  exportTitle,
  fillDays,
  lastDaysRange,
  longDayLabel,
  shortDayLabel,
  statsRangeError,
  sumStats,
  type StatsRange
} from './adStats'

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend)

const PRESETS = [7, 14, 30, 90] as const

/** Which preset the range is, or null when it is a custom one. */
function presetOf(range: StatsRange, today: string): number | null {
  return (
    PRESETS.find(days => {
      const r = lastDaysRange(today, days)
      return r.from === range.from && r.to === range.to
    }) ?? null
  )
}

export function AdStatsTab({ ad }: { ad: AdEntity }) {
  const today = luandaToday()
  const [range, setRange] = useState<StatsRange>(() => defaultStatsRange(today))
  const [exporting, setExporting] = useState(false)
  const rangeError = statsRangeError(range)
  const stats = useAdStats(ad.id, range)
  const isStory = ad.type === 'story'

  const days = useMemo(
    () => (stats.data ? fillDays(range, ad.id, stats.data) : []),
    [stats.data, range, ad.id]
  )
  const totals = useMemo(() => sumStats(days), [days])

  const columns: DataTableColumn[] = [
    { key: 'day', header: 'Dia', mobile: 'title' },
    { key: 'views', header: 'Vistas', align: 'right', mobile: 'meta', mobileLabel: true },
    { key: 'clicks', header: 'Cliques', align: 'right', mobile: 'meta', mobileLabel: true },
    { key: 'ctr', header: 'CTR', align: 'right', mobile: 'meta', mobileLabel: true },
    { key: 'cta', header: 'Cliques na acção', align: 'right', mobile: 'meta', mobileLabel: true },
    { key: 'cta_rate', header: 'Taxa de acção', align: 'right', mobile: 'meta', mobileLabel: true },
    ...(isStory
      ? [{ key: 'done', header: 'Histórias concluídas', align: 'right' as const, mobile: 'meta' as const, mobileLabel: true }]
      : [])
  ]

  async function exportSheet() {
    setExporting(true)
    try {
      await downloadSheet({
        filename: exportFilename(ad, range),
        sheetName: 'Estatísticas',
        title: exportTitle(ad),
        period: exportPeriod(range),
        rows: buildExportRows(days, { isStory })
      })
    } catch {
      showToast('error', 'Não foi possível gerar o ficheiro. Tente outra vez.')
    } finally {
      setExporting(false)
    }
  }

  const loaded = !!stats.data && !rangeError
  const noViews = loaded && totals.views === 0

  return (
    <div className="flex flex-col gap-4">
      <Section
        title="Período"
        description={`Dias de Luanda, no máximo ${STATS_MAX_DAYS}.`}
        actions={
          <Button
            variant="secondary"
            icon={<Download size={16} aria-hidden="true" />}
            loading={exporting}
            disabled={!loaded}
            onClick={() => void exportSheet()}
          >
            Exportar
          </Button>
        }
      >
        <div className="flex flex-wrap items-end gap-4">
          <Segmented
            label="Intervalos habituais"
            // A custom range matches no preset, so none is highlighted.
            value={String(presetOf(range, today) ?? '')}
            onChange={v => setRange(lastDaysRange(today, Number(v)))}
            options={PRESETS.map(d => ({ value: String(d), label: `${d} dias` }))}
          />
          <div className="w-44">
            <FormField
              label="De"
              type="date"
              value={range.from}
              max={range.to || undefined}
              onChange={e => setRange(r => ({ ...r, from: e.target.value }))}
            />
          </div>
          <div className="w-44">
            <FormField
              label="Até"
              type="date"
              value={range.to}
              min={range.from || undefined}
              onChange={e => setRange(r => ({ ...r, to: e.target.value }))}
            />
          </div>
        </div>
        {rangeError && (
          <p role="alert" className="text-xs text-red-600 dark:text-red-400">
            {rangeError}
          </p>
        )}
      </Section>

      {!rangeError && stats.isLoading && (
        <p role="status" className="px-1 text-sm text-gray-500 dark:text-gray-400">
          A carregar as estatísticas…
        </p>
      )}
      {!rangeError && stats.isError && (
        <Section>
          <p role="alert" className="text-sm text-gray-700 dark:text-gray-200">
            Não foi possível ler as estatísticas.{' '}
            <button
              type="button"
              className="font-medium text-primary-300 underline dark:text-primary-100"
              onClick={() => void stats.refetch()}
            >
              Tentar de novo
            </button>
          </p>
        </Section>
      )}

      {loaded && (
        <>
          <div
            className={
              isStory
                ? 'grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6'
                : 'grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5'
            }
          >
            <StatCard label="Vistas" value={formatCount(totals.views)} icon={<Eye size={18} />} />
            <StatCard label="Cliques" value={formatCount(totals.clicks)} icon={<MousePointerClick size={18} />} />
            <StatCard
              label="CTR"
              value={formatRate(adRate(totals.clicks, totals.views))}
              hint="Cliques sobre vistas"
              icon={<Percent size={18} />}
              tone="brand"
            />
            <StatCard label="Cliques na acção" value={formatCount(totals.cta_clicks)} icon={<Zap size={18} />} />
            <StatCard
              label="Taxa de acção"
              value={formatRate(adRate(totals.cta_clicks, totals.views))}
              hint="Acções sobre vistas"
              icon={<Percent size={18} />}
              tone="brand"
            />
            {isStory && (
              <StatCard
                label="Histórias vistas até ao fim"
                value={formatCount(totals.story_completions)}
                icon={<CheckCircle2 size={18} />}
              />
            )}
          </div>

          {noViews && (
            <Section>
              <p className="text-sm text-gray-600 dark:text-gray-300">
                Sem vistas neste período. Os números aparecem assim que os passageiros virem o anúncio.
              </p>
            </Section>
          )}

          <Section title="Vistas e cliques por dia">
            <div className="relative h-64 w-full">
              <Bar
                aria-label="Vistas e cliques por dia"
                data={{
                  labels: days.map(d => shortDayLabel(d.day)),
                  datasets: [
                    { label: 'Vistas', data: days.map(d => d.views), backgroundColor: '#e0212d' },
                    { label: 'Cliques', data: days.map(d => d.clicks), backgroundColor: '#10B981' }
                  ]
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { display: true, position: 'bottom' } },
                  scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
                }}
              />
            </div>
          </Section>

          <Section title="Dia a dia">
            <DataTable
              columns={columns}
              caption="Estatísticas do anúncio por dia"
              state={{ isLoading: false, isError: false, isEmpty: days.length === 0 }}
              empty={{ title: 'Sem dias neste intervalo' }}
            >
              {days.map(d => (
                <tr key={d.day}>
                  <td className="px-3 py-2.5 font-medium text-dark dark:text-light">{longDayLabel(d.day)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{formatCount(d.views)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{formatCount(d.clicks)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{formatRate(adRate(d.clicks, d.views))}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{formatCount(d.cta_clicks)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{formatRate(adRate(d.cta_clicks, d.views))}</td>
                  {isStory && (
                    <td className="px-3 py-2.5 text-right tabular-nums">{formatCount(d.story_completions)}</td>
                  )}
                </tr>
              ))}
              <tr className="bg-gray-100/70 font-semibold text-dark dark:bg-gray-700/40 dark:text-light">
                <td className="px-3 py-2.5">Total</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{formatCount(totals.views)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{formatCount(totals.clicks)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{formatRate(adRate(totals.clicks, totals.views))}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{formatCount(totals.cta_clicks)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{formatRate(adRate(totals.cta_clicks, totals.views))}</td>
                {isStory && (
                  <td className="px-3 py-2.5 text-right tabular-nums">{formatCount(totals.story_completions)}</td>
                )}
              </tr>
            </DataTable>
            <p className="text-xs text-gray-500 dark:text-gray-400">{NOTE_VIEWS_PER_DAY}</p>
          </Section>
        </>
      )}
    </div>
  )
}
