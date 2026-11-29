import {
  AD_NEW_USER_DAYS_DEFAULT,
  AD_PRIORITY_MAX,
  AD_PRIORITY_MIN,
  AD_STORY_SLIDES_MAX,
  AD_STORY_SLIDES_MIN,
  AD_STORY_SLIDE_DEFAULT_MS,
  AD_STORY_SLIDE_MAX_MS,
  AD_STORY_SLIDE_MIN_MS,
  AD_TEXT_LIMITS
} from '@rafaelpilartes/kandengue-shared/constants'
import { isAllowedAdUrl } from '@rafaelpilartes/kandengue-shared/functions'
import type {
  AdAppTarget,
  AdRidesFilter,
  AdStatus,
  AdTextTone,
  AdType,
  AdUserAge
} from '@rafaelpilartes/kandengue-shared/types'
import type {
  AdCta,
  AdImage,
  AdInterface
} from '@rafaelpilartes/kandengue-shared/interfaces'
import type { AdEntity } from '@/core/entities/Ad'
import type { AdWritePayload } from '@/core/interfaces/IAdminAdRepository'
import { fromLuandaInput, toLuandaInput } from '@/utils/luandaTime'

export type AdCtaKind = AdCta['kind']

export interface SlideDraft {
  /** Local key, so React keeps a slide's upload state when the slides are reordered. */
  key: string
  image: AdImage | null
  /** Seconds, as typed. */
  duration_s: string
}

/** Everything the form edits. Fields of other types stay put when the type changes. */
export interface AdFormState {
  type: AdType
  status: AdStatus
  internal_name: string
  title: string
  subtitle: string
  body: string
  cta_label: string
  /** '#rrggbb' or '' for none. */
  bg_color: string
  text_tone: AdTextTone
  card_image: AdImage | null
  // promo_code (and a story whose final action applies a code)
  promo_code: string
  // app_screen
  target: AdAppTarget | ''
  // partner
  sponsor_name: string
  sponsor_logo: AdImage | null
  sponsor_website: string
  sponsor_whatsapp: string
  sponsor_phone: string
  // story
  slides: SlideDraft[]
  end_cta_kind: AdCtaKind | ''
  end_cta_target: AdAppTarget | ''
  end_cta_url: string
  end_cta_phone: string
  end_cta_message: string
  // audience
  region_codes: string[]
  user_age: AdUserAge
  new_user_days: string
  rides: AdRidesFilter
  // calendar (Luanda clock, `datetime-local` text)
  start_at: string
  end_at: string
  priority: string
}

const HOUR_MS = 3_600_000
const DAY_MS = 86_400_000

let slideSeq = 0
export function newSlideKey(): string {
  slideSeq += 1
  return `slide-${Date.now().toString(36)}-${slideSeq}`
}

/** A blank form: starts at the next full hour, Luanda time, and runs for 30 days. */
export function emptyAdForm(now: Date = new Date()): AdFormState {
  const start = new Date(Math.ceil(now.getTime() / HOUR_MS) * HOUR_MS)
  const end = new Date(start.getTime() + 30 * DAY_MS)
  return {
    type: 'promo_code',
    status: 'draft',
    internal_name: '',
    title: '',
    subtitle: '',
    body: '',
    cta_label: '',
    bg_color: '',
    text_tone: 'light',
    card_image: null,
    promo_code: '',
    target: '',
    sponsor_name: '',
    sponsor_logo: null,
    sponsor_website: '',
    sponsor_whatsapp: '',
    sponsor_phone: '',
    slides: [],
    end_cta_kind: '',
    end_cta_target: '',
    end_cta_url: '',
    end_cta_phone: '',
    end_cta_message: '',
    region_codes: [],
    user_age: 'any',
    new_user_days: String(AD_NEW_USER_DAYS_DEFAULT),
    rides: 'any',
    start_at: toLuandaInput(start),
    end_at: toLuandaInput(end),
    priority: '50'
  }
}

export function adToFormState(ad: AdEntity): AdFormState {
  const cta = ad.end_cta
  return {
    ...emptyAdForm(ad.start_at),
    type: ad.type,
    status: ad.status,
    internal_name: ad.internal_name,
    title: ad.title,
    subtitle: ad.subtitle ?? '',
    body: ad.body ?? '',
    cta_label: ad.cta_label,
    bg_color: ad.bg_color ?? '',
    text_tone: ad.text_tone,
    card_image: ad.card_image,
    promo_code: ad.promo_code ?? '',
    target: ad.target ?? '',
    sponsor_name: ad.sponsor?.name ?? '',
    sponsor_logo: ad.sponsor?.logo ?? null,
    sponsor_website: ad.sponsor?.website ?? '',
    sponsor_whatsapp: ad.sponsor?.whatsapp ?? '',
    sponsor_phone: ad.sponsor?.phone ?? '',
    slides: (ad.slides ?? []).map(s => ({
      key: newSlideKey(),
      image: s.image,
      duration_s: String((s.duration_ms ?? AD_STORY_SLIDE_DEFAULT_MS) / 1000)
    })),
    end_cta_kind: cta?.kind ?? '',
    end_cta_target: cta?.kind === 'open_screen' ? cta.target : '',
    end_cta_url: cta?.kind === 'open_url' ? cta.url : '',
    end_cta_phone: cta?.kind === 'whatsapp' || cta?.kind === 'call' ? cta.phone : '',
    end_cta_message: cta?.kind === 'whatsapp' ? (cta.message ?? '') : '',
    region_codes: ad.audience.region_codes ?? [],
    user_age: ad.audience.user_age ?? 'any',
    new_user_days: String(ad.audience.new_user_days ?? AD_NEW_USER_DAYS_DEFAULT),
    rides: ad.audience.rides ?? 'any',
    start_at: toLuandaInput(ad.start_at),
    end_at: toLuandaInput(ad.end_at),
    priority: String(ad.priority)
  }
}

/** A story's final action applies a code only with this kind. */
export function usesPromoCode(form: Pick<AdFormState, 'type' | 'end_cta_kind'>): boolean {
  return (
    form.type === 'promo_code' ||
    (form.type === 'story' && form.end_cta_kind === 'apply_promo')
  )
}

export type AdFormErrors = Partial<Record<string, string>>

const HEX_RE = /^#[0-9a-fA-F]{6}$/
/**
 * An Angolan number for an ad (WhatsApp or call button), reduced to the digits
 * the API stores: `244` + 9 digits, the 9 starting with `9` (mobile) or `2`
 * (landline). Mirrors the API's `normalizeAdPhone`; returns `null` when the
 * input cannot be a valid number.
 */
export function normalizeAdPhone(raw: string): string | null {
  const digits = raw.replace(/[\s\-().]/g, '').replace(/^\+/, '')
  if (!/^\d+$/.test(digits)) return null
  const full = digits.length === 9 ? `244${digits}` : digits
  return /^244[29]\d{8}$/.test(full) ? full : null
}

export const PHONE_ERROR = 'Indique um número angolano (ex.: 923 456 789).'

const isPhone = (raw: string) => normalizeAdPhone(raw) !== null

/** The number as the API wants it; only called after validation, so the fallback is never sent. */
const phoneDigits = (raw: string) => normalizeAdPhone(raw) ?? raw.trim()

function tooLong(value: string, max: number, label: string): string | undefined {
  return value.trim().length > max
    ? `${label}: no máximo ${max} caracteres.`
    : undefined
}

/**
 * What the API would refuse, found before the request. It mirrors the contract
 * of `POST /api/v1/admin/ads` (the server stays the authority).
 *
 * `promoCodeKnown` is the lookup of `promotions/{code}`: true when it exists,
 * false when it does not, null while it has not been read. Only a code the
 * lookup confirmed passes.
 */
export function validateAdForm(
  form: AdFormState,
  opts: { promoCodeKnown?: boolean | null } = {}
): AdFormErrors {
  const e: AdFormErrors = {}
  const set = (key: string, message: string | undefined) => {
    if (message) e[key] = message
  }

  // Content
  if (!form.internal_name.trim()) e.internal_name = 'Indique o nome interno.'
  else set('internal_name', tooLong(form.internal_name, AD_TEXT_LIMITS.internal_name, 'Nome interno'))
  if (!form.title.trim()) e.title = 'Indique o título.'
  else set('title', tooLong(form.title, AD_TEXT_LIMITS.title, 'Título'))
  set('subtitle', tooLong(form.subtitle, AD_TEXT_LIMITS.subtitle, 'Subtítulo'))
  set('body', tooLong(form.body, AD_TEXT_LIMITS.body, 'Texto'))
  if (!form.cta_label.trim()) e.cta_label = 'Indique o texto do botão.'
  else set('cta_label', tooLong(form.cta_label, AD_TEXT_LIMITS.cta_label, 'Texto do botão'))
  if (form.bg_color && !HEX_RE.test(form.bg_color))
    e.bg_color = 'Use uma cor no formato #RRGGBB.'
  if (!form.card_image) e.card_image = 'Carregue a imagem do cartão.'

  // By type
  if (usesPromoCode(form)) {
    if (!form.promo_code.trim()) e.promo_code = 'Indique o código promocional.'
    else if (opts.promoCodeKnown === false) e.promo_code = 'Este código não existe.'
    else if (opts.promoCodeKnown !== true)
      e.promo_code = 'Aguarde a confirmação de que o código existe.'
  }

  if (form.type === 'app_screen' && !form.target)
    e.target = 'Escolha o ecrã de destino.'

  if (form.type === 'partner') {
    if (!form.sponsor_name.trim()) e.sponsor_name = 'Indique o nome do patrocinador.'
    else set('sponsor_name', tooLong(form.sponsor_name, AD_TEXT_LIMITS.sponsor_name, 'Nome do patrocinador'))
    const website = form.sponsor_website.trim()
    const whatsapp = form.sponsor_whatsapp.trim()
    const phone = form.sponsor_phone.trim()
    if (!website && !whatsapp && !phone)
      e.sponsor_contact = 'Indique pelo menos um contacto: site, WhatsApp ou telefone.'
    if (website && !isAllowedAdUrl(website))
      e.sponsor_website = 'O site tem de começar por https://.'
    if (whatsapp && !isPhone(whatsapp))
      e.sponsor_whatsapp = PHONE_ERROR
    if (phone && !isPhone(phone))
      e.sponsor_phone = PHONE_ERROR
  }

  if (form.type === 'story') {
    if (form.slides.length < AD_STORY_SLIDES_MIN)
      e.slides = 'Acrescente pelo menos um diapositivo.'
    else if (form.slides.length > AD_STORY_SLIDES_MAX)
      e.slides = `No máximo ${AD_STORY_SLIDES_MAX} diapositivos.`
    form.slides.forEach((slide, i) => {
      if (!slide.image) e[`slide_${i}`] = 'Carregue a imagem deste diapositivo.'
      const seconds = Number(slide.duration_s)
      const min = AD_STORY_SLIDE_MIN_MS / 1000
      const max = AD_STORY_SLIDE_MAX_MS / 1000
      if (!slide.duration_s.trim() || !Number.isFinite(seconds) || seconds < min || seconds > max)
        e[`slide_${i}_duration`] = `Entre ${min} e ${max} segundos.`
    })

    switch (form.end_cta_kind) {
      case '':
        e.end_cta_kind = 'Escolha a acção final da história.'
        break
      case 'open_screen':
        if (!form.end_cta_target) e.end_cta_target = 'Escolha o ecrã de destino.'
        break
      case 'open_url':
        if (!form.end_cta_url.trim() || !isAllowedAdUrl(form.end_cta_url.trim()))
          e.end_cta_url = 'Indique um endereço que comece por https://.'
        break
      case 'whatsapp':
      case 'call':
        if (!isPhone(form.end_cta_phone))
          e.end_cta_phone = PHONE_ERROR
        if (form.end_cta_kind === 'whatsapp')
          set('end_cta_message', tooLong(form.end_cta_message, AD_TEXT_LIMITS.whatsapp_message, 'Mensagem'))
        break
      default:
        break
    }
  }

  // Audience
  if (form.user_age !== 'any') {
    const days = Number(form.new_user_days)
    if (!Number.isInteger(days) || days < 1 || days > 365)
      e.new_user_days = 'Entre 1 e 365 dias.'
  }

  // Calendar
  const start = fromLuandaInput(form.start_at)
  const end = fromLuandaInput(form.end_at)
  if (!start) e.start_at = 'Indique a data e a hora de início.'
  if (!end) e.end_at = 'Indique a data e a hora de fim.'
  if (start && end && end <= start)
    e.end_at = 'O fim tem de ser posterior ao início.'

  const priority = Number(form.priority)
  if (
    !form.priority.trim() ||
    !Number.isInteger(priority) ||
    priority < AD_PRIORITY_MIN ||
    priority > AD_PRIORITY_MAX
  )
    e.priority = `Um número inteiro entre ${AD_PRIORITY_MIN} e ${AD_PRIORITY_MAX}.`

  return e
}

const optional = (value: string): string | undefined => {
  const t = value.trim()
  return t ? t : undefined
}

function buildEndCta(form: AdFormState): AdCta | undefined {
  switch (form.end_cta_kind) {
    case 'apply_promo':
      return { kind: 'apply_promo' }
    case 'open_screen':
      return form.end_cta_target
        ? { kind: 'open_screen', target: form.end_cta_target }
        : undefined
    case 'open_url':
      return { kind: 'open_url', url: form.end_cta_url.trim() }
    case 'whatsapp':
      return {
        kind: 'whatsapp',
        phone: phoneDigits(form.end_cta_phone),
        ...(optional(form.end_cta_message)
          ? { message: form.end_cta_message.trim() }
          : {})
      }
    case 'call':
      return { kind: 'call', phone: phoneDigits(form.end_cta_phone) }
    default:
      return undefined
  }
}

/**
 * The request body: only the fields that belong to the chosen type (the others
 * stay in the form, so switching type back and forth loses nothing), dates as
 * ISO strings. Call it only on a form that passed `validateAdForm`.
 */
export function buildAdPayload(form: AdFormState, status: AdStatus): AdWritePayload {
  const audience: AdInterface['audience'] = {
    ...(form.region_codes.length > 0 ? { region_codes: form.region_codes } : {}),
    user_age: form.user_age,
    ...(form.user_age !== 'any' ? { new_user_days: Number(form.new_user_days) } : {}),
    rides: form.rides
  }

  const payload: AdWritePayload = {
    type: form.type,
    status,
    internal_name: form.internal_name.trim(),
    title: form.title.trim(),
    ...(optional(form.subtitle) ? { subtitle: form.subtitle.trim() } : {}),
    ...(optional(form.body) ? { body: form.body.trim() } : {}),
    cta_label: form.cta_label.trim(),
    card_image: form.card_image as AdImage,
    ...(form.bg_color ? { bg_color: form.bg_color.toLowerCase() } : {}),
    text_tone: form.text_tone,
    start_at: (fromLuandaInput(form.start_at) as Date).toISOString(),
    end_at: (fromLuandaInput(form.end_at) as Date).toISOString(),
    priority: Number(form.priority),
    audience
  }

  if (usesPromoCode(form)) payload.promo_code = form.promo_code.trim().toUpperCase()
  if (form.type === 'app_screen' && form.target) payload.target = form.target
  if (form.type === 'partner') {
    payload.sponsor = {
      name: form.sponsor_name.trim(),
      ...(form.sponsor_logo ? { logo: form.sponsor_logo } : {}),
      ...(optional(form.sponsor_website) ? { website: form.sponsor_website.trim() } : {}),
      ...(optional(form.sponsor_whatsapp) ? { whatsapp: phoneDigits(form.sponsor_whatsapp) } : {}),
      ...(optional(form.sponsor_phone) ? { phone: phoneDigits(form.sponsor_phone) } : {})
    }
  }
  if (form.type === 'story') {
    payload.slides = form.slides.map(s => ({
      image: s.image as AdImage,
      duration_ms: Math.round(Number(s.duration_s) * 1000)
    }))
    const endCta = buildEndCta(form)
    if (endCta) payload.end_cta = endCta
  }
  return payload
}

/** The name a copy gets, kept inside the limit of the field. */
export function copyName(name: string): string {
  const suffix = ' (cópia)'
  const room = AD_TEXT_LIMITS.internal_name - suffix.length
  return `${name.length > room ? name.slice(0, room).trimEnd() : name}${suffix}`
}

/**
 * A duplicate of an ad as a request body: a draft with "(cópia)" in the
 * internal name, everything else as it was.
 */
export function buildDuplicatePayload(ad: AdEntity): AdWritePayload {
  const form = adToFormState(ad)
  form.internal_name = copyName(ad.internal_name)
  const payload = buildAdPayload(form, 'draft')
  // The copy keeps the original's dates exactly, even if they are in the past.
  payload.start_at = ad.start_at.toISOString()
  payload.end_at = ad.end_at.toISOString()
  return payload
}

const ERROR_LABELS: Record<string, string> = {
  internal_name: 'Nome interno',
  title: 'Título',
  subtitle: 'Subtítulo',
  body: 'Texto do detalhe',
  cta_label: 'Texto do botão',
  bg_color: 'Cor de fundo',
  card_image: 'Imagem do cartão',
  promo_code: 'Código promocional',
  target: 'Ecrã de destino',
  sponsor_name: 'Nome do patrocinador',
  sponsor_contact: 'Contactos',
  sponsor_website: 'Site',
  sponsor_whatsapp: 'WhatsApp',
  sponsor_phone: 'Telefone',
  slides: 'Diapositivos',
  end_cta_kind: 'Acção final',
  end_cta_target: 'Acção final: ecrã',
  end_cta_url: 'Acção final: site',
  end_cta_phone: 'Acção final: número',
  end_cta_message: 'Acção final: mensagem',
  new_user_days: 'Conta criada há',
  start_at: 'Início',
  end_at: 'Fim',
  priority: 'Prioridade'
}

/** The label of the field an error key belongs to, for the summary at the top of the form. */
export function errorLabel(key: string): string {
  const slide = /^slide_(\d+)(_duration)?$/.exec(key)
  if (slide)
    return `Diapositivo ${Number(slide[1]) + 1}${slide[2] ? ': duração' : ''}`
  return ERROR_LABELS[key] ?? key
}

/** "Título: Indique o título." for each error, in the order they were found. */
export function summariseErrors(errors: AdFormErrors): string[] {
  return Object.entries(errors)
    .filter((entry): entry is [string, string] => !!entry[1])
    .map(([key, message]) => `${errorLabel(key)}: ${message}`)
}
