import { useState, type ReactNode } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Clapperboard,
  Handshake,
  Plus,
  Smartphone,
  Ticket,
  Trash2
} from 'lucide-react'
import {
  AD_APP_TARGETS,
  AD_APP_TARGET_LABELS,
  AD_RIDES_FILTER_LABELS,
  AD_STORY_SLIDES_MAX,
  AD_STORY_SLIDE_DEFAULT_MS,
  AD_STORY_SLIDE_MAX_MS,
  AD_STORY_SLIDE_MIN_MS,
  AD_TEXT_LIMITS,
  AD_TYPES,
  AD_TYPE_LABELS,
  AD_USER_AGE_LABELS
} from '@rafaelpilartes/kandengue-shared/constants'
import type {
  AdRidesFilter,
  AdTextTone,
  AdType,
  AdUserAge
} from '@rafaelpilartes/kandengue-shared/types'
import { AdImageUploader } from '@/components/ads/AdImageUploader'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { FormField, SelectField, TextAreaField, fieldLabel } from '@/components/ui/field'
import { Section } from '@/components/ui/panel'
import { StatusBadge } from '@/components/ui/status-badge'
import { cn } from '@/lib/tailwind-merge'
import { useAdRegions, usePromoCodeCheck } from '@/viewModels/AdViewModel'
import {
  formatPromotionValue,
  promotionStatusKey
} from '@/pages/main/Promotions/promotionStatus'
import { describeAudience } from './adAudience'
import {
  newSlideKey,
  usesPromoCode,
  type AdCtaKind,
  type AdFormErrors,
  type AdFormState
} from './adFormModel'

export type SetField = <K extends keyof AdFormState>(
  key: K,
  value: AdFormState[K]
) => void

interface SectionProps {
  form: AdFormState
  set: SetField
  errors: AdFormErrors
  storageKey: string
}

const TYPE_CARDS: Record<AdType, { icon: ReactNode; text: string }> = {
  promo_code: {
    icon: <Ticket size={20} aria-hidden="true" />,
    text: 'Mostra um código promocional que o passageiro aplica na próxima corrida.'
  },
  app_screen: {
    icon: <Smartphone size={20} aria-hidden="true" />,
    text: 'Leva o passageiro a um ecrã da app, como pedir uma moto.'
  },
  partner: {
    icon: <Handshake size={20} aria-hidden="true" />,
    text: 'Anúncio de um parceiro, com o nome, o logótipo e os contactos dele.'
  },
  story: {
    icon: <Clapperboard size={20} aria-hidden="true" />,
    text: 'Uma história em ecrã inteiro, com vários diapositivos e uma acção no fim.'
  }
}

/** The type of the ad: four cards, one chosen. */
export function TypeSection({
  form,
  set
}: Pick<SectionProps, 'form' | 'set'>) {
  return (
    <Section
      title="Tipo de anúncio"
      description="O que acontece quando o passageiro toca no cartão. Pode mudar de tipo: o que já escreveu fica guardado."
    >
      <div
        role="radiogroup"
        aria-label="Tipo de anúncio"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2"
      >
        {AD_TYPES.map(type => {
          const selected = form.type === type
          return (
            <button
              key={type}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => set('type', type)}
              className={cn(
                'flex items-start gap-3 rounded-lg border p-4 text-left transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200',
                selected
                  ? 'border-primary-200 bg-primary-50 dark:border-primary-200/60 dark:bg-primary-900/40'
                  : 'border-gray-300 bg-light hover:bg-gray-100 dark:border-gray-600 dark:bg-dark dark:hover:bg-gray-700'
              )}
            >
              <span
                className={cn(
                  'mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg',
                  selected
                    ? 'bg-primary-200 text-white'
                    : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-200'
                )}
              >
                {TYPE_CARDS[type].icon}
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-sm font-semibold text-dark dark:text-light">
                  {AD_TYPE_LABELS[type]}
                </span>
                <span className="text-xs text-gray-600 dark:text-gray-300">
                  {TYPE_CARDS[type].text}
                </span>
              </span>
            </button>
          )
        })}
      </div>
    </Section>
  )
}

const counter = (value: string, max: number) => `${value.trim().length}/${max}`

const TONES: { value: AdTextTone; label: string; hint: string }[] = [
  { value: 'light', label: 'Texto claro', hint: 'Sobre imagens escuras' },
  { value: 'dark', label: 'Texto escuro', hint: 'Sobre imagens claras' }
]

export function ContentSection({
  form,
  set,
  errors,
  storageKey
}: SectionProps) {
  const swatch = /^#[0-9a-fA-F]{6}$/.test(form.bg_color) ? form.bg_color : '#e0212d'
  return (
    <>
      <Section
        title="Conteúdo"
        description="O que o passageiro lê no cartão e, ao tocar, no detalhe."
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <FormField
              label="Nome interno"
              required
              value={form.internal_name}
              maxLength={AD_TEXT_LIMITS.internal_name}
              onChange={e => set('internal_name', e.target.value)}
              error={errors.internal_name}
              hint={`Só aparece no painel. ${counter(form.internal_name, AD_TEXT_LIMITS.internal_name)}`}
              placeholder="Ex.: Natal 2026 – 20 % de desconto"
            />
          </div>
          <div className="md:col-span-2">
            <FormField
              label="Título"
              required
              value={form.title}
              maxLength={AD_TEXT_LIMITS.title}
              onChange={e => set('title', e.target.value)}
              error={errors.title}
              hint={counter(form.title, AD_TEXT_LIMITS.title)}
              placeholder="Ex.: 20 % na sua próxima corrida"
            />
          </div>
          <div className="md:col-span-2">
            <FormField
              label="Subtítulo"
              value={form.subtitle}
              maxLength={AD_TEXT_LIMITS.subtitle}
              onChange={e => set('subtitle', e.target.value)}
              error={errors.subtitle}
              hint={counter(form.subtitle, AD_TEXT_LIMITS.subtitle)}
              placeholder="Uma linha por baixo do título"
            />
          </div>
          <div className="md:col-span-2">
            <TextAreaField
              label="Texto do detalhe"
              value={form.body}
              maxLength={AD_TEXT_LIMITS.body}
              rows={5}
              onChange={e => set('body', e.target.value)}
              error={errors.body}
              hint={`Aparece quando o passageiro abre o anúncio. ${counter(form.body, AD_TEXT_LIMITS.body)}`}
            />
          </div>
          <FormField
            label="Texto do botão"
            required
            value={form.cta_label}
            maxLength={AD_TEXT_LIMITS.cta_label}
            onChange={e => set('cta_label', e.target.value)}
            error={errors.cta_label}
            hint={counter(form.cta_label, AD_TEXT_LIMITS.cta_label)}
            placeholder="Ex.: Usar agora"
          />
          <div className="flex flex-col gap-1.5">
            <label className={fieldLabel} htmlFor="ad-bg-color-hex">
              Cor de fundo
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                aria-label="Escolher a cor de fundo"
                value={swatch}
                onChange={e => set('bg_color', e.target.value)}
                className="h-10 w-12 shrink-0 cursor-pointer rounded-lg border border-gray-300 bg-light p-1 dark:border-gray-600 dark:bg-baseBgDark"
              />
              <input
                id="ad-bg-color-hex"
                type="text"
                value={form.bg_color}
                maxLength={7}
                placeholder="#E0212D"
                aria-invalid={!!errors.bg_color}
                onChange={e => set('bg_color', e.target.value.trim())}
                className="w-full rounded-lg border border-gray-300 bg-light px-3 py-2 font-mono text-sm uppercase text-dark placeholder:text-gray-500 focus:border-primary-200 focus:outline-none focus:ring-2 focus:ring-primary-200/30 aria-[invalid=true]:border-red-500 dark:border-gray-600 dark:bg-baseBgDark dark:text-light dark:placeholder:text-gray-400"
              />
              {form.bg_color && (
                <Button variant="ghost" size="sm" onClick={() => set('bg_color', '')}>
                  Sem cor
                </Button>
              )}
            </div>
            <p
              className={cn(
                'text-xs',
                errors.bg_color
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-gray-500 dark:text-gray-400'
              )}
            >
              {errors.bg_color ?? 'Aparece por trás da imagem enquanto ela carrega.'}
            </p>
          </div>
          <div
            role="radiogroup"
            aria-label="Tom do texto"
            className="flex flex-col gap-1.5 md:col-span-2"
          >
            <span className={fieldLabel}>Tom do texto</span>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {TONES.map(tone => {
                const selected = form.text_tone === tone.value
                return (
                  <button
                    key={tone.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => set('text_tone', tone.value)}
                    className={cn(
                      'flex items-center gap-3 rounded-lg border px-4 py-2.5 text-left transition-colors',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200',
                      selected
                        ? 'border-primary-200 bg-primary-50 dark:border-primary-200/60 dark:bg-primary-900/40'
                        : 'border-gray-300 bg-light hover:bg-gray-100 dark:border-gray-600 dark:bg-dark dark:hover:bg-gray-700'
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className="grid h-8 w-10 shrink-0 place-items-center rounded-md text-xs font-bold"
                      style={
                        tone.value === 'light'
                          ? { backgroundColor: '#1f2937', color: '#ffffff' }
                          : { backgroundColor: '#f3f4f6', color: '#111827' }
                      }
                    >
                      Aa
                    </span>
                    <span className="flex flex-col">
                      <span className="text-sm font-medium text-dark dark:text-light">
                        {tone.label}
                      </span>
                      <span className="text-xs text-gray-500 dark:text-gray-400">
                        {tone.hint}
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </Section>

      <Section
        title="Imagem do cartão"
        description="Ocupa o cartão todo. Use uma imagem sem texto escrito: o título e o botão são desenhados por cima."
      >
        <AdImageUploader
          kind="card"
          storageKey={storageKey}
          label="Imagem do cartão"
          required
          value={form.card_image}
          onChange={image => set('card_image', image)}
          error={errors.card_image}
        />
      </Section>
    </>
  )
}

/** The promotion behind a code: its discount, or why it cannot be used. Shown under the code field. */
function PromoCodeField({
  form,
  set,
  errors,
  label = 'Código promocional'
}: Pick<SectionProps, 'form' | 'set' | 'errors'> & { label?: string }) {
  const { code, typing, lookup, known } = usePromoCodeCheck(form.promo_code)
  const found = lookup.data

  let status: ReactNode = null
  if (code && !typing) {
    if (lookup.isLoading) {
      status = <span className="text-gray-500 dark:text-gray-400">A verificar o código…</span>
    } else if (lookup.isError) {
      status = (
        <span className="text-red-600 dark:text-red-400">
          Não foi possível verificar o código. Tente outra vez.
        </span>
      )
    } else if (found) {
      status = (
        <span className="inline-flex flex-wrap items-center gap-2 text-gray-700 dark:text-gray-200">
          <Badge tone="success">Existe</Badge>
          Desconto de {formatPromotionValue(found)}
          <StatusBadge domain="promotion" value={promotionStatusKey(found)} />
        </span>
      )
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <FormField
        label={label}
        required
        value={form.promo_code}
        maxLength={20}
        onChange={e => set('promo_code', e.target.value.toUpperCase())}
        className="font-mono uppercase tracking-wider"
        placeholder="Ex.: BEMVINDO2026"
        error={
          errors.promo_code ??
          (known === false ? 'Este código não existe.' : undefined)
        }
        hint="Tem de ser um código que já exista em Promoções."
      />
      {status && <p className="text-xs">{status}</p>}
    </div>
  )
}

const targetOptions = AD_APP_TARGETS.map(t => ({
  value: t,
  label: AD_APP_TARGET_LABELS[t]
}))

const CTA_KINDS: { value: AdCtaKind; label: string }[] = [
  { value: 'apply_promo', label: 'Aplicar um código promocional' },
  { value: 'open_screen', label: 'Abrir um ecrã da app' },
  { value: 'open_url', label: 'Abrir um site' },
  { value: 'whatsapp', label: 'Abrir o WhatsApp' },
  { value: 'call', label: 'Ligar' }
]

function SlidesEditor({ form, set, errors, storageKey }: SectionProps) {
  const [removing, setRemoving] = useState<string | null>(null)
  const slides = form.slides

  const update = (key: string, patch: Partial<AdFormState['slides'][number]>) =>
    set(
      'slides',
      slides.map(s => (s.key === key ? { ...s, ...patch } : s))
    )
  const move = (index: number, delta: -1 | 1) => {
    const next = [...slides]
    const target = index + delta
    if (target < 0 || target >= next.length) return
    ;[next[index], next[target]] = [next[target], next[index]]
    set('slides', next)
  }

  return (
    <div className="flex flex-col gap-3">
      {errors.slides && (
        <p role="alert" className="text-xs text-red-600 dark:text-red-400">
          {errors.slides}
        </p>
      )}
      <ol className="flex flex-col gap-3">
        {slides.map((slide, i) => (
          <li
            key={slide.key}
            className="flex flex-col gap-3 rounded-lg border border-gray-200 p-3 dark:border-gray-700 sm:flex-row"
          >
            <AdImageUploader
              kind="slide"
              storageKey={storageKey}
              label={`Diapositivo ${i + 1}`}
              required
              value={slide.image}
              onChange={image => update(slide.key, { image })}
              error={errors[`slide_${i}`]}
            />
            <div className="flex flex-1 flex-col justify-between gap-3">
              <div className="max-w-[12rem]">
                <FormField
                  label="Duração"
                  type="number"
                  unit="s"
                  min={AD_STORY_SLIDE_MIN_MS / 1000}
                  max={AD_STORY_SLIDE_MAX_MS / 1000}
                  step={0.5}
                  value={slide.duration_s}
                  onChange={e => update(slide.key, { duration_s: e.target.value })}
                  error={errors[`slide_${i}_duration`]}
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<ArrowUp size={14} aria-hidden="true" />}
                  disabled={i === 0}
                  aria-label={`Subir o diapositivo ${i + 1}`}
                  onClick={() => move(i, -1)}
                >
                  Subir
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<ArrowDown size={14} aria-hidden="true" />}
                  disabled={i === slides.length - 1}
                  aria-label={`Descer o diapositivo ${i + 1}`}
                  onClick={() => move(i, 1)}
                >
                  Descer
                </Button>
                {removing === slide.key ? (
                  <>
                    <Button
                      variant="dangerSolid"
                      size="sm"
                      onClick={() => {
                        set('slides', slides.filter(s => s.key !== slide.key))
                        setRemoving(null)
                      }}
                    >
                      Confirmar
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setRemoving(null)}>
                      Manter
                    </Button>
                  </>
                ) : (
                  <Button
                    variant="danger"
                    size="sm"
                    icon={<Trash2 size={14} aria-hidden="true" />}
                    aria-label={`Remover o diapositivo ${i + 1}`}
                    onClick={() => setRemoving(slide.key)}
                  >
                    Remover
                  </Button>
                )}
              </div>
            </div>
          </li>
        ))}
      </ol>
      <Button
        variant="secondary"
        className="self-start"
        icon={<Plus size={16} aria-hidden="true" />}
        disabled={slides.length >= AD_STORY_SLIDES_MAX}
        onClick={() =>
          set('slides', [
            ...slides,
            {
              key: newSlideKey(),
              image: null,
              duration_s: String(AD_STORY_SLIDE_DEFAULT_MS / 1000)
            }
          ])
        }
      >
        Adicionar diapositivo
      </Button>
      <p className="text-xs text-gray-500 dark:text-gray-400">
        {slides.length === AD_STORY_SLIDES_MAX
          ? `O máximo são ${AD_STORY_SLIDES_MAX} diapositivos.`
          : `De 1 a ${AD_STORY_SLIDES_MAX} diapositivos; cada um fica em ecrã inteiro entre 2 e 15 segundos.`}
      </p>
    </div>
  )
}

/** The fields that belong to the chosen type. */
export function TypeSpecificSection(props: SectionProps) {
  const { form, set, errors, storageKey } = props

  if (form.type === 'promo_code') {
    return (
      <Section
        title="Código promocional"
        description="O código que o anúncio mostra e aplica na próxima corrida do passageiro."
      >
        <div className="max-w-md">
          <PromoCodeField form={form} set={set} errors={errors} />
        </div>
      </Section>
    )
  }

  if (form.type === 'app_screen') {
    return (
      <Section
        title="Ecrã de destino"
        description="O ecrã da app que se abre quando o passageiro toca no botão."
      >
        <div className="max-w-md">
          <SelectField
            label="Ecrã de destino"
            required
            placeholder="Escolha um ecrã"
            value={form.target}
            onChange={e => set('target', e.target.value as AdFormState['target'])}
            options={targetOptions}
            error={errors.target}
          />
        </div>
      </Section>
    )
  }

  if (form.type === 'partner') {
    return (
      <Section
        title="Patrocinador"
        description="Quem paga o anúncio. O cartão mostra “Patrocinado” e o logótipo; o detalhe mostra os contactos."
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <FormField
              label="Nome do patrocinador"
              required
              value={form.sponsor_name}
              maxLength={AD_TEXT_LIMITS.sponsor_name}
              onChange={e => set('sponsor_name', e.target.value)}
              error={errors.sponsor_name}
              hint={counter(form.sponsor_name, AD_TEXT_LIMITS.sponsor_name)}
            />
          </div>
          <div className="md:col-span-2">
            <AdImageUploader
              kind="logo"
              storageKey={storageKey}
              label="Logótipo"
              value={form.sponsor_logo}
              onChange={image => set('sponsor_logo', image)}
            />
          </div>
          <div className="md:col-span-2 flex flex-col gap-1">
            <p className="text-sm font-medium text-dark dark:text-light">Contactos</p>
            <p
              className={cn(
                'text-xs',
                errors.sponsor_contact
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-gray-500 dark:text-gray-400'
              )}
              role={errors.sponsor_contact ? 'alert' : undefined}
            >
              {errors.sponsor_contact ?? 'Pelo menos um: site, WhatsApp ou telefone.'}
            </p>
          </div>
          <div className="md:col-span-2">
            <FormField
              label="Site"
              type="url"
              inputMode="url"
              value={form.sponsor_website}
              onChange={e => set('sponsor_website', e.target.value)}
              error={errors.sponsor_website}
              placeholder="https://www.exemplo.ao"
              hint="Tem de começar por https://."
            />
          </div>
          <FormField
            label="WhatsApp"
            type="tel"
            value={form.sponsor_whatsapp}
            onChange={e => set('sponsor_whatsapp', e.target.value)}
            error={errors.sponsor_whatsapp}
            placeholder="923 456 789"
            hint="Número angolano, com ou sem +244."
          />
          <FormField
            label="Telefone"
            type="tel"
            value={form.sponsor_phone}
            onChange={e => set('sponsor_phone', e.target.value)}
            error={errors.sponsor_phone}
            placeholder="923 456 789"
            hint="Número angolano, com ou sem +244."
          />
        </div>
      </Section>
    )
  }

  // story
  return (
    <>
      <Section
        title="Diapositivos"
        description="Cada diapositivo é uma imagem em ecrã inteiro. Pode reordená-los."
      >
        <SlidesEditor {...props} />
      </Section>
      <Section
        title="Acção final"
        description="O botão que aparece na história e o que ele faz."
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="md:col-span-2 max-w-md">
            <SelectField
              label="O que faz o botão"
              required
              placeholder="Escolha uma acção"
              value={form.end_cta_kind}
              onChange={e => set('end_cta_kind', e.target.value as AdFormState['end_cta_kind'])}
              options={CTA_KINDS}
              error={errors.end_cta_kind}
            />
          </div>
          {form.end_cta_kind === 'apply_promo' && usesPromoCode(form) && (
            <div className="md:col-span-2 max-w-md">
              <PromoCodeField form={form} set={set} errors={errors} />
            </div>
          )}
          {form.end_cta_kind === 'open_screen' && (
            <SelectField
              label="Ecrã de destino"
              required
              placeholder="Escolha um ecrã"
              value={form.end_cta_target}
              onChange={e => set('end_cta_target', e.target.value as AdFormState['end_cta_target'])}
              options={targetOptions}
              error={errors.end_cta_target}
            />
          )}
          {form.end_cta_kind === 'open_url' && (
            <div className="md:col-span-2">
              <FormField
                label="Endereço do site"
                type="url"
                inputMode="url"
                required
                value={form.end_cta_url}
                onChange={e => set('end_cta_url', e.target.value)}
                error={errors.end_cta_url}
                placeholder="https://www.exemplo.ao"
                hint="Tem de começar por https://."
              />
            </div>
          )}
          {(form.end_cta_kind === 'whatsapp' || form.end_cta_kind === 'call') && (
            <FormField
              label="Número"
              type="tel"
              required
              value={form.end_cta_phone}
              onChange={e => set('end_cta_phone', e.target.value)}
              error={errors.end_cta_phone}
              placeholder="923 456 789"
              hint="Número angolano, com ou sem +244."
            />
          )}
          {form.end_cta_kind === 'whatsapp' && (
            <div className="md:col-span-2">
              <FormField
                label="Mensagem inicial"
                value={form.end_cta_message}
                maxLength={AD_TEXT_LIMITS.whatsapp_message}
                onChange={e => set('end_cta_message', e.target.value)}
                error={errors.end_cta_message}
                hint={`Já vem escrita quando o WhatsApp abre. ${counter(form.end_cta_message, AD_TEXT_LIMITS.whatsapp_message)}`}
              />
            </div>
          )}
        </div>
      </Section>
    </>
  )
}

const userAgeOptions = (Object.keys(AD_USER_AGE_LABELS) as AdUserAge[]).map(v => ({
  value: v,
  label: AD_USER_AGE_LABELS[v]
}))
const ridesOptions = (Object.keys(AD_RIDES_FILTER_LABELS) as AdRidesFilter[]).map(v => ({
  value: v,
  label: AD_RIDES_FILTER_LABELS[v]
}))

export function AudienceSection({
  form,
  set,
  errors
}: Pick<SectionProps, 'form' | 'set' | 'errors'>) {
  const regions = useAdRegions()
  const names = new Map((regions.data ?? []).map(r => [r.code, r.name]))
  const toggle = (code: string) =>
    set(
      'region_codes',
      form.region_codes.includes(code)
        ? form.region_codes.filter(c => c !== code)
        : [...form.region_codes, code]
    )

  return (
    <Section
      title="Público"
      description="Quem vê o anúncio. Sem nenhuma restrição, vê-o todo o passageiro."
    >
      <div className="flex flex-col gap-5">
        <div role="group" aria-label="Regiões" className="flex flex-col gap-1.5">
          <span className={fieldLabel}>Regiões</span>
          {regions.isLoading && (
            <p role="status" className="text-xs text-gray-500 dark:text-gray-400">
              A carregar as regiões…
            </p>
          )}
          {regions.isError && (
            <p className="text-xs text-red-600 dark:text-red-400">
              Não foi possível carregar as regiões.{' '}
              <button
                type="button"
                className="font-medium underline"
                onClick={() => void regions.refetch()}
              >
                Tentar de novo
              </button>
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {(regions.data ?? []).map(region => {
              const on = form.region_codes.includes(region.code)
              return (
                <button
                  key={region.code}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(region.code)}
                  className={cn(
                    'rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200',
                    on
                      ? 'border-primary-200 bg-primary-50 text-primary-600 dark:border-primary-200/60 dark:bg-primary-900/40 dark:text-primary-100'
                      : 'border-gray-300 bg-light text-gray-700 hover:bg-gray-100 dark:border-gray-600 dark:bg-dark dark:text-gray-200 dark:hover:bg-gray-700'
                  )}
                >
                  {region.name}
                </button>
              )
            })}
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {form.region_codes.length === 0
              ? 'Nenhuma escolhida: o anúncio aparece em todas as regiões.'
              : `${form.region_codes.length === 1 ? '1 região escolhida' : `${form.region_codes.length} regiões escolhidas`}.`}
            {form.region_codes.length > 0 && (
              <>
                {' '}
                <button
                  type="button"
                  className="font-medium text-primary-300 underline dark:text-primary-100"
                  onClick={() => set('region_codes', [])}
                >
                  Limpar
                </button>
              </>
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <SelectField
            label="Clientes"
            value={form.user_age}
            onChange={e => set('user_age', e.target.value as AdUserAge)}
            options={userAgeOptions}
          />
          {form.user_age !== 'any' && (
            <FormField
              label="Conta criada há"
              type="number"
              unit="dias"
              min={1}
              max={365}
              value={form.new_user_days}
              onChange={e => set('new_user_days', e.target.value)}
              error={errors.new_user_days}
              hint="Quem a criou há menos dias é “novo”; há mais, “antigo”."
            />
          )}
          <SelectField
            label="Corridas"
            value={form.rides}
            onChange={e => set('rides', e.target.value as AdRidesFilter)}
            options={ridesOptions}
          />
        </div>

        <p className="rounded-lg bg-gray-50 px-4 py-3 text-sm text-gray-700 dark:bg-gray-800/60 dark:text-gray-200">
          <span className="font-medium">Quem vê: </span>
          {describeAudience(
            {
              region_codes: form.region_codes,
              user_age: form.user_age,
              new_user_days: Number(form.new_user_days) || undefined,
              rides: form.rides
            },
            names
          )}
        </p>
      </div>
    </Section>
  )
}

export function ScheduleSection({
  form,
  set,
  errors
}: Pick<SectionProps, 'form' | 'set' | 'errors'>) {
  return (
    <Section
      title="Calendário e prioridade"
      description="Quando o anúncio aparece, e qual vem primeiro quando há vários."
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <FormField
          label="Início"
          type="datetime-local"
          required
          value={form.start_at}
          onChange={e => set('start_at', e.target.value)}
          error={errors.start_at}
          hint="Hora de Luanda."
        />
        <FormField
          label="Fim"
          type="datetime-local"
          required
          value={form.end_at}
          onChange={e => set('end_at', e.target.value)}
          error={errors.end_at}
          hint="Hora de Luanda."
        />
        <FormField
          label="Prioridade"
          type="number"
          required
          min={0}
          max={100}
          step={1}
          value={form.priority}
          onChange={e => set('priority', e.target.value)}
          error={errors.priority}
          hint="De 0 a 100. Maior aparece primeiro."
        />
      </div>
    </Section>
  )
}
