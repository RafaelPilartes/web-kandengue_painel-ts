import { useState } from 'react'
import type { RateBandInterface } from '@rafaelpilartes/kandengue-shared/interfaces'
import { RATE_BAND_NAME_MAX_LENGTH } from '@rafaelpilartes/kandengue-shared/constants'
import { isValidClockTime } from '@rafaelpilartes/kandengue-shared/functions'
import { AppModal } from '@/components/modal/AppModal'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/field'

type Draft = {
  name: string
  start_time: string
  end_time: string
  base_fare: string
  price_per_km: string
  price_per_minute: string
  wait_time_free_minutes: string
}

const toDraft = (band: RateBandInterface): Draft => ({
  name: band.name ?? '',
  start_time: band.start_time,
  end_time: band.end_time,
  base_fare: String(band.base_fare),
  price_per_km: String(band.price_per_km),
  price_per_minute: String(band.price_per_minute),
  wait_time_free_minutes: String(band.wait_time_free_minutes)
})

const NUMBER_FIELDS = [
  { key: 'base_fare', label: 'Preço de partida', unit: 'Kz', hint: 'Cobra-se em qualquer corrida, mesmo de 0 km.' },
  { key: 'price_per_km', label: 'Por km', unit: 'Kz/km', hint: 'Multiplica pela distância da rota.' },
  { key: 'price_per_minute', label: 'Por minuto de espera', unit: 'Kz/min', hint: 'Só depois dos minutos grátis. O tempo a conduzir não se cobra.' },
  { key: 'wait_time_free_minutes', label: 'Minutos de espera grátis', unit: 'min', hint: 'Os primeiros minutos de espera não se cobram.' }
] as const

/**
 * Adds or edits one band. Saving only hands the band back to the form: nothing
 * is written until "Rever e gravar".
 */
export function BandModal({
  band,
  onSave,
  onClose
}: {
  /** The band being edited, or the pre-filled draft of a new one. */
  band: RateBandInterface
  onSave: (band: RateBandInterface) => void
  onClose: () => void
}) {
  const [draft, setDraft] = useState<Draft>(() => toDraft(band))
  const [tried, setTried] = useState(false)
  const set = (key: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setDraft(prev => ({ ...prev, [key]: e.target.value }))

  const errors: Partial<Record<keyof Draft, string>> = {}
  if (!isValidClockTime(draft.start_time)) errors.start_time = 'Indique a hora, por exemplo 06:30.'
  if (!isValidClockTime(draft.end_time)) errors.end_time = 'Indique a hora, por exemplo 17:30.'
  for (const f of NUMBER_FIELDS) {
    const value = draft[f.key]
    if (value.trim() === '' || !Number.isFinite(Number(value)) || Number(value) < 0) {
      errors[f.key] = 'Tem de ser um número igual ou superior a 0.'
    }
  }
  const shown = (key: keyof Draft) => (tried ? errors[key] : undefined)

  const save = () => {
    setTried(true)
    if (Object.keys(errors).length > 0) return
    // An empty name is an absent key: never `""` or `undefined` inside a band.
    const { name: _previousName, ...rest } = band
    const name = draft.name.trim()
    onSave({
      ...rest,
      ...(name ? { name } : {}),
      start_time: draft.start_time,
      end_time: draft.end_time,
      base_fare: Number(draft.base_fare),
      price_per_km: Number(draft.price_per_km),
      price_per_minute: Number(draft.price_per_minute),
      wait_time_free_minutes: Number(draft.wait_time_free_minutes)
    })
  }

  return (
    <AppModal
      isOpen
      variant="center"
      size="md"
      onClose={onClose}
      title="Faixa horária"
      description="O fim não conta: uma faixa que acaba às 17:30 deixa as 17:30 para a seguinte. O fim pode passar a meia-noite."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={save}>Guardar faixa</Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <FormField
          label="Nome da faixa (opcional)"
          hint="Aparece no painel e no detalhe da corrida, para explicar o preço. Se ficar vazio, mostram-se as horas."
          maxLength={RATE_BAND_NAME_MAX_LENGTH}
          value={draft.name}
          onChange={set('name')}
        />
        <div className="grid grid-cols-2 gap-3">
          <FormField
            label="Começa às"
            type="time"
            value={draft.start_time}
            error={shown('start_time')}
            onChange={set('start_time')}
          />
          <FormField
            label="Acaba às"
            type="time"
            value={draft.end_time}
            error={shown('end_time')}
            onChange={set('end_time')}
          />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {NUMBER_FIELDS.map(f => (
            <FormField
              key={f.key}
              label={f.label}
              unit={f.unit}
              hint={f.hint}
              type="number"
              min={0}
              value={draft[f.key]}
              error={shown(f.key)}
              onChange={set(f.key)}
            />
          ))}
        </div>
      </div>
    </AppModal>
  )
}
