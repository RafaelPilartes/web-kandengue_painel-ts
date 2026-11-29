import { useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import type { RateBandInterface } from '@rafaelpilartes/kandengue-shared/interfaces'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/ui/panel'
import { useConfirm } from '@/hooks/useConfirm'
import { formatKwanza } from '@/utils/number'
import { bandOrder, bandTitle, firstGap } from '@/utils/pricingProfileForm'
import { BandModal } from './BandModal'
import { BandsBar, bandColor } from './BandsBar'

/** The band a new card starts from: the first uncovered hours, if any. */
export function newBandDraft(bands: RateBandInterface[]): RateBandInterface {
  const gap = firstGap(bands)
  return {
    start_time: gap?.start ?? '00:00',
    end_time: gap?.end ?? '00:00',
    base_fare: 0,
    price_per_km: 0,
    price_per_minute: 0,
    wait_time_free_minutes: 0
  }
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col">
      <dt className="text-xs text-gray-500 dark:text-gray-400">{label}</dt>
      <dd className="text-sm font-semibold tabular-nums text-dark dark:text-light">{value}</dd>
    </div>
  )
}

/** "Faixas horárias": the 24 h bar, one summary card per band, add/edit/remove. */
export function BandsSection({
  bands,
  onChange,
  error
}: {
  bands: RateBandInterface[]
  onChange: (bands: RateBandInterface[]) => void
  /** Messages of the lib about the bands as a whole. */
  error?: string
}) {
  const confirm = useConfirm()
  // `index` -1 is a new band; `null` is closed.
  const [editing, setEditing] = useState<{ index: number; band: RateBandInterface } | null>(null)

  const remove = async (index: number) => {
    const title = bandTitle(bands, index)
    const ok = await confirm({
      title: `Remover a ${title}?`,
      description:
        'A faixa sai do perfil. Só se grava depois de rever, e as horas que ela cobria ficam sem faixa até se juntar outra.',
      confirmLabel: 'Remover faixa',
      tone: 'danger'
    })
    if (ok) onChange(bands.filter((_, i) => i !== index))
  }

  const save = (band: RateBandInterface) => {
    if (!editing) return
    onChange(
      editing.index === -1
        ? [...bands, band]
        : bands.map((b, i) => (i === editing.index ? band : b))
    )
    setEditing(null)
  }

  return (
    <Panel
      title="Faixas horárias"
      description="O preço muda conforme a hora do dia. As faixas cobrem as 24 horas, sem se sobreporem."
      actions={
        <Button
          variant="secondary"
          size="sm"
          icon={<Plus size={14} aria-hidden="true" />}
          onClick={() => setEditing({ index: -1, band: newBandDraft(bands) })}
        >
          Adicionar faixa
        </Button>
      }
    >
      <BandsBar bands={bands} />
      {error && /pelo menos/.test(error) && (
        <p role="alert" className="text-sm text-primary-300 dark:text-primary-100">
          {error}
        </p>
      )}
      <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {bandOrder(bands).map(i => {
          const band = bands[i]!
          return (
            <li
              key={i}
              className="flex flex-col gap-3 rounded-lg border border-gray-200 p-4 dark:border-gray-700"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-dark dark:text-light">
                    <span
                      aria-hidden="true"
                      className={`h-3 w-3 shrink-0 rounded-sm ${bandColor(i).dot}`}
                    />
                    {bandTitle(bands, i)}
                  </h3>
                  {band.name?.trim() && (
                    <p className="text-sm tabular-nums text-gray-600 dark:text-gray-300">
                      Das {band.start_time} às {band.end_time}
                    </p>
                  )}
                </div>
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Editar ${bandTitle(bands, i)}`}
                    icon={<Pencil size={14} aria-hidden="true" />}
                    onClick={() => setEditing({ index: i, band })}
                  >
                    Editar
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Remover ${bandTitle(bands, i)}`}
                    disabled={bands.length <= 1}
                    icon={<Trash2 size={14} aria-hidden="true" />}
                    onClick={() => void remove(i)}
                  >
                    Remover
                  </Button>
                </div>
              </div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4 lg:grid-cols-2 2xl:grid-cols-4">
                <Stat label="Partida" value={formatKwanza(band.base_fare)} />
                <Stat label="Por km" value={`${formatKwanza(band.price_per_km)}/km`} />
                <Stat label="Espera, por min" value={`${formatKwanza(band.price_per_minute)}/min`} />
                <Stat label="Espera grátis" value={`${band.wait_time_free_minutes} min`} />
              </dl>
            </li>
          )
        })}
      </ul>
      {editing && (
        <BandModal band={editing.band} onSave={save} onClose={() => setEditing(null)} />
      )}
    </Panel>
  )
}
