import { AD_APP_TARGET_LABELS } from '@rafaelpilartes/kandengue-shared/constants'
import type { AdAppTarget, AdTextTone, AdType } from '@rafaelpilartes/kandengue-shared/types'
import type { AdCta } from '@rafaelpilartes/kandengue-shared/interfaces'
import { luandaDayOf } from '@rafaelpilartes/kandengue-shared/functions'
import type { AdEntity } from '@/core/entities/Ad'
import type { AdFormState } from '@/pages/main/Ads/adFormModel'
import { fromLuandaInput } from '@/utils/luandaTime'

/** What the phone preview needs to draw an ad: the same for a saved ad and for the form. */
export interface AdPreviewData {
  type: AdType
  title: string
  subtitle: string
  body: string
  ctaLabel: string
  imageUrl: string | null
  /** width / height of the card image; 2 until there is one. */
  imageRatio: number
  bgColor: string
  tone: AdTextTone
  promoCode: string
  targetLabel: string
  sponsor: {
    name: string
    logoUrl: string | null
    website: string
    whatsapp: string
    phone: string
  } | null
  slides: { url: string | null }[]
  endCtaKind: AdCta['kind'] | null
  /** "Válido até dd/MM/yyyy" for a promo code, as the app words it; '' when unknown. */
  validUntil: string
}

const DEFAULT_RATIO = 2

const ratioOf = (image: { width: number; height: number } | null | undefined) =>
  image && image.width > 0 && image.height > 0 ? image.width / image.height : DEFAULT_RATIO

/**
 * The app's `validUntilLabel`: `end_at` is exclusive, so the last day is the
 * Luanda day of the instant just before it.
 */
export function validUntilLabel(end: Date | null): string {
  if (!end || Number.isNaN(end.getTime())) return ''
  const [year, month, date] = luandaDayOf(new Date(end.getTime() - 1)).split('-')
  return `Válido até ${date}/${month}/${year}`
}

const targetLabel = (target: AdAppTarget | '' | undefined) =>
  target ? AD_APP_TARGET_LABELS[target] : ''

export function previewFromForm(form: AdFormState): AdPreviewData {
  return {
    type: form.type,
    title: form.title,
    subtitle: form.subtitle,
    body: form.body,
    ctaLabel: form.cta_label,
    imageUrl: form.card_image?.url ?? null,
    imageRatio: ratioOf(form.card_image),
    bgColor: form.bg_color,
    tone: form.text_tone,
    promoCode: form.promo_code.trim().toUpperCase(),
    targetLabel: targetLabel(form.target),
    sponsor:
      form.type === 'partner'
        ? {
            name: form.sponsor_name,
            logoUrl: form.sponsor_logo?.url ?? null,
            website: form.sponsor_website,
            whatsapp: form.sponsor_whatsapp,
            phone: form.sponsor_phone
          }
        : null,
    slides: form.slides.map(s => ({ url: s.image?.url ?? null })),
    endCtaKind: form.end_cta_kind || null,
    validUntil: validUntilLabel(fromLuandaInput(form.end_at))
  }
}

export function previewFromAd(ad: AdEntity): AdPreviewData {
  return {
    type: ad.type,
    title: ad.title,
    subtitle: ad.subtitle ?? '',
    body: ad.body ?? '',
    ctaLabel: ad.cta_label,
    imageUrl: ad.card_image?.url ?? null,
    imageRatio: ratioOf(ad.card_image),
    bgColor: ad.bg_color ?? '',
    tone: ad.text_tone,
    promoCode: ad.promo_code ?? '',
    targetLabel: targetLabel(ad.target),
    sponsor: ad.sponsor
      ? {
          name: ad.sponsor.name,
          logoUrl: ad.sponsor.logo?.url ?? null,
          website: ad.sponsor.website ?? '',
          whatsapp: ad.sponsor.whatsapp ?? '',
          phone: ad.sponsor.phone ?? ''
        }
      : null,
    slides: (ad.slides ?? []).map(s => ({ url: s.image?.url ?? null })),
    endCtaKind: ad.end_cta?.kind ?? null,
    validUntil: validUntilLabel(ad.end_at)
  }
}
