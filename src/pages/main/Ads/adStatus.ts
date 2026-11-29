import type { AdStatus } from '@rafaelpilartes/kandengue-shared/types'

export interface AdStatusAction {
  to: AdStatus
  /** The button: a verb. */
  label: string
  /** The question the confirm dialog asks, with the ad's name. */
  confirmTitle: (name: string) => string
  /** The consequence, one sentence. */
  confirmDescription: string
  tone: 'primary' | 'danger'
}

const ACTIVATE: AdStatusAction = {
  to: 'active',
  label: 'Activar',
  confirmTitle: name => `Activar “${name}”?`,
  confirmDescription:
    'O anúncio passa a aparecer aos passageiros que cumprirem o público e o calendário.',
  tone: 'primary'
}

const PAUSE: AdStatusAction = {
  to: 'paused',
  label: 'Pausar',
  confirmTitle: name => `Pausar “${name}”?`,
  confirmDescription:
    'O anúncio deixa de aparecer. Pode voltar a activá-lo quando quiser.',
  tone: 'primary'
}

const TO_DRAFT: AdStatusAction = {
  to: 'draft',
  label: 'Voltar a rascunho',
  confirmTitle: name => `Voltar “${name}” a rascunho?`,
  confirmDescription:
    'O anúncio deixa de aparecer e fica por publicar. As estatísticas já recolhidas mantêm-se.',
  tone: 'primary'
}

const ARCHIVE: AdStatusAction = {
  to: 'archived',
  label: 'Arquivar',
  confirmTitle: name => `Arquivar “${name}”?`,
  confirmDescription:
    'O anúncio deixa de aparecer. Um anúncio arquivado só pode voltar a rascunho.',
  tone: 'danger'
}

/**
 * The status changes the API accepts from each status, in the order the
 * buttons show. An archived ad can only go back to draft.
 */
const ACTIONS: Record<AdStatus, AdStatusAction[]> = {
  draft: [ACTIVATE, ARCHIVE],
  active: [PAUSE, TO_DRAFT, ARCHIVE],
  paused: [ACTIVATE, TO_DRAFT, ARCHIVE],
  archived: [TO_DRAFT]
}

export function statusActionsFor(status: AdStatus): AdStatusAction[] {
  return ACTIONS[status]
}

export type AdVisibility = {
  label: string
  tone: 'success' | 'info' | 'warning' | 'neutral'
}

/**
 * Whether the ad is reaching passengers right now, in words: the status alone
 * is not enough, because an active ad outside its dates is not shown.
 */
export function describeVisibility(
  ad: { status: AdStatus; start_at: Date; end_at: Date },
  now: Date
): AdVisibility {
  if (ad.status === 'draft') return { label: 'Rascunho: ainda não está publicado', tone: 'neutral' }
  if (ad.status === 'paused') return { label: 'Em pausa: não aparece', tone: 'warning' }
  if (ad.status === 'archived') return { label: 'Arquivado: não aparece', tone: 'neutral' }
  const t = now.getTime()
  if (t < ad.start_at.getTime()) return { label: 'Activo, mas ainda não começou', tone: 'info' }
  if (t >= ad.end_at.getTime()) return { label: 'Activo, mas já terminou', tone: 'warning' }
  return { label: 'A aparecer agora', tone: 'success' }
}
