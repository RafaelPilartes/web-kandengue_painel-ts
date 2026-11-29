import { AD_APP_TARGET_LABELS } from '@rafaelpilartes/kandengue-shared/constants'
import type { AdCta } from '@rafaelpilartes/kandengue-shared/interfaces'

/** What the final button of a story does, in a sentence. */
export function describeEndCta(
  cta: AdCta | undefined,
  promoCode?: string
): string {
  if (!cta) return '—'
  switch (cta.kind) {
    case 'apply_promo':
      return promoCode
        ? `Aplica o código ${promoCode} na próxima corrida`
        : 'Aplica o código promocional na próxima corrida'
    case 'open_screen':
      return `Abre o ecrã “${AD_APP_TARGET_LABELS[cta.target]}”`
    case 'open_url':
      return `Abre o site ${cta.url}`
    case 'whatsapp':
      return cta.message
        ? `Abre o WhatsApp de ${cta.phone} com a mensagem “${cta.message}”`
        : `Abre o WhatsApp de ${cta.phone}`
    case 'call':
      return `Liga para ${cta.phone}`
  }
}
