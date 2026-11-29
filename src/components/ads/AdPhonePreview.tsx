import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import {
  Battery,
  Bell,
  Bike,
  Car,
  Clock,
  Globe,
  Home,
  ImageIcon,
  MessageCircle,
  Package,
  Phone,
  Play,
  Search,
  Signal,
  User,
  Wifi,
  X
} from 'lucide-react'
import { AD_SPONSORED_LABEL } from '@rafaelpilartes/kandengue-shared/constants'
import { Segmented } from '@/components/ui/segmented'
import { cn } from '@/lib/tailwind-merge'
import type { AdPreviewData } from './adPreviewData'

/*
 * The passenger app's home, drawn to scale, with THIS ad where the carousel is.
 * The card spec mirrors the app exactly (the app agent builds from the same):
 * the image's own ratio (2:1), radius 20, full-bleed image on `bg_color`, a dark
 * scrim when there is an image AND the text is light, 16 padding, pill button
 * at the bottom left. What a tap opens follows `useAdCardPress`: `app_screen`
 * goes straight to its target (no detail), a story opens the viewer, the rest
 * open the detail.
 *
 * The phone is always light, whatever the panel's theme: it is a picture of
 * the app, not part of the panel. So nothing in here uses `dark:` classes and
 * every text sets its own colour.
 */

const BRAND = '#e0212d'
const PHONE_W = 360
const PHONE_H = 740
/** The phone's screen is the frame minus its 8 px bezel on each side. */
const SCREEN_W = PHONE_W - 16
/** As the app: `screenWidth - 48`, so the next card peeks in the right gutter. */
const CARD_W = SCREEN_W - 48
const SIDE_PADDING = 20
const CARD_GAP = 12
const MUTED = '#6b7280'
const INK = '#111827'

type View = 'card' | 'detail' | 'story'

/** Scrim behind the text of a card with light text: transparent at the top, 55% black at the bottom. */
export const CARD_SCRIM =
  'linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,0.55) 100%)'

function cardBackground(data: AdPreviewData): string {
  if (/^#[0-9a-fA-F]{6}$/.test(data.bgColor)) return data.bgColor
  return data.tone === 'light' ? '#1f2937' : '#f3f4f6'
}

const textOf = (value: string, placeholder: string) =>
  value.trim() ? value : placeholder

/** Scales the fixed-size phone down to the width it is given (a phone screen, a narrow column). */
function useFitScale() {
  const ref = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const update = () => setScale(Math.min(1, el.clientWidth / PHONE_W) || 1)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return { ref, scale }
}

function StatusBar({ onDark = false }: { onDark?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className="absolute inset-x-0 top-0 z-20 flex h-11 items-center justify-between px-7 pt-1 text-[13px] font-semibold"
      style={{ color: onDark ? '#ffffff' : INK }}
    >
      <span>9:41</span>
      <span className="flex items-center gap-1">
        <Signal size={13} />
        <Wifi size={13} />
        <Battery size={16} />
      </span>
    </div>
  )
}

/** The "Patrocinado" chip on the card: translucent black, white text. */
function SponsoredChip({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full bg-black/45 px-2 py-[3px] text-[11px] font-medium leading-none text-white',
        className
      )}
    >
      {AD_SPONSORED_LABEL}
    </span>
  )
}

/** The sponsor's logo in a white circle: 32 on the card, 36 with a border in the detail. */
function SponsorLogo({
  sponsor,
  size = 32,
  className
}: {
  sponsor: NonNullable<AdPreviewData['sponsor']>
  size?: number
  className?: string
}) {
  const initial = sponsor.name.trim().charAt(0).toUpperCase()
  const inner = size === 32 ? 22 : 26
  return (
    <span
      className={cn(
        'grid shrink-0 place-items-center overflow-hidden rounded-full bg-white text-[13px] font-bold',
        className
      )}
      style={{ width: size, height: size, color: INK }}
    >
      {sponsor.logoUrl ? (
        <img
          src={sponsor.logoUrl}
          alt=""
          className="object-contain"
          style={{ width: inner, height: inner }}
        />
      ) : (
        initial || <ImageIcon size={14} />
      )}
    </span>
  )
}

/** The card of the home carousel, as the app draws it. */
export function AdCardPreview({ data }: { data: AdPreviewData }) {
  const light = data.tone === 'light'
  const ink = light ? '#ffffff' : INK
  const pill: CSSProperties = light
    ? { backgroundColor: '#ffffff', color: INK }
    : { backgroundColor: '#000000', color: '#ffffff' }

  return (
    <div
      className="relative aspect-[2/1] shrink-0 overflow-hidden rounded-[20px] shadow-[0_4px_14px_rgba(0,0,0,0.14)]"
      style={{ width: CARD_W, backgroundColor: cardBackground(data) }}
    >
      {data.imageUrl ? (
        <img
          src={data.imageUrl}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <div
          className="absolute inset-0 grid place-items-center opacity-30"
          style={{ color: ink }}
        >
          <ImageIcon size={36} />
        </div>
      )}
      {data.imageUrl && light && (
        <div
          className="absolute inset-0"
          style={{ background: CARD_SCRIM }}
        />
      )}

      <div className="absolute inset-0 flex flex-col justify-between p-4">
        <div className="flex items-start justify-between">
          {data.type === 'partner' ? <SponsoredChip /> : <span />}
          {data.type === 'partner' && data.sponsor?.logoUrl ? (
            <SponsorLogo sponsor={data.sponsor} />
          ) : data.type === 'story' ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-black/45 px-2 py-[3px] text-[11px] font-medium leading-none text-white">
              <Play size={10} fill="currentColor" aria-hidden="true" />
              História
            </span>
          ) : null}
        </div>

        <div style={{ color: ink }}>
          <p className="line-clamp-2 text-[18px] font-bold leading-[22px]">
            {textOf(data.title, 'O título aparece aqui')}
          </p>
          {data.subtitle.trim() && (
            <p className="mt-0.5 line-clamp-1 text-[14px] opacity-[0.85]">
              {data.subtitle}
            </p>
          )}
          <span
            className="mt-3 inline-flex max-w-full self-start rounded-full px-[14px] py-2 text-[13px] font-medium leading-none"
            style={pill}
          >
            {textOf(data.ctaLabel, 'Botão')}
          </span>
        </div>
      </div>
    </div>
  )
}

/** A card that is not this ad: only its first 16 px show, beside the real one. */
function NeighbourCard() {
  return (
    <div
      aria-hidden="true"
      className="aspect-[2/1] shrink-0 rounded-[20px] bg-gradient-to-br from-gray-200 to-gray-100"
      style={{ width: CARD_W }}
    />
  )
}

function ServiceTile({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <div className="flex flex-1 flex-col items-center gap-1.5 rounded-2xl border border-gray-100 bg-gray-50 py-3">
      <span style={{ color: BRAND }}>{icon}</span>
      <span className="text-[12px] font-medium" style={{ color: INK }}>
        {label}
      </span>
    </div>
  )
}

function TabBar() {
  const items = [
    { icon: <Home size={20} />, label: 'Início', active: true },
    { icon: <Clock size={20} />, label: 'Histórico', active: false },
    { icon: <Bell size={20} />, label: 'Avisos', active: false },
    { icon: <User size={20} />, label: 'Perfil', active: false }
  ]
  return (
    <div
      aria-hidden="true"
      className="absolute inset-x-0 bottom-0 z-10 flex h-[74px] items-start justify-around border-t border-gray-100 bg-white pt-2.5"
    >
      {items.map(item => (
        <span
          key={item.label}
          className="flex flex-col items-center gap-0.5 text-[10px] font-medium"
          style={{ color: item.active ? BRAND : '#9ca3af' }}
        >
          {item.icon}
          {item.label}
        </span>
      ))}
      <span className="absolute bottom-1.5 h-1 w-28 rounded-full bg-black/80" />
    </div>
  )
}

function HomeView({ data }: { data: AdPreviewData }) {
  return (
    <div className="absolute inset-0 bg-white" style={{ color: INK }}>
      <div className="px-4 pt-12">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[12px] text-gray-500">Bom dia,</p>
            <p className="text-[20px] font-bold leading-6">Maria Fernandes</p>
          </div>
          <span className="grid h-10 w-10 place-items-center rounded-full bg-gray-100 text-[13px] font-semibold text-gray-600">
            MF
          </span>
        </div>
        <div className="mt-4 flex h-11 items-center gap-2 rounded-2xl bg-gray-100 px-3.5 text-[14px] text-gray-500">
          <Search size={16} aria-hidden="true" />
          Para onde vamos?
        </div>
        <div className="mt-3 flex gap-2.5">
          <ServiceTile icon={<Bike size={22} />} label="Moto" />
          <ServiceTile icon={<Car size={22} />} label="Carro" />
          <ServiceTile icon={<Package size={22} />} label="Entrega" />
        </div>
        <p className="mt-5 text-[15px] font-semibold">Para si</p>
      </div>

      <div
        className="mt-2.5 flex overflow-hidden"
        style={{ gap: CARD_GAP, paddingLeft: SIDE_PADDING }}
      >
        <AdCardPreview data={data} />
        <NeighbourCard />
      </div>
      <div aria-hidden="true" className="mt-3 flex justify-center gap-1.5">
        <span className="h-1.5 w-4 rounded-full" style={{ backgroundColor: BRAND }} />
        <span className="h-1.5 w-1.5 rounded-full bg-gray-300" />
        <span className="h-1.5 w-1.5 rounded-full bg-gray-300" />
      </div>

      <div className="mt-5 px-4" aria-hidden="true">
        <p className="text-[15px] font-semibold">Últimas corridas</p>
        {[0, 1].map(i => (
          <div key={i} className="mt-3 flex items-center gap-3">
            <span className="h-10 w-10 rounded-xl bg-gray-100" />
            <span className="flex flex-1 flex-col gap-1.5">
              <span className="h-2.5 w-2/3 rounded bg-gray-100" />
              <span className="h-2 w-1/3 rounded bg-gray-100" />
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

/** The app's `PrimaryButton`: a full-width pill, brand fill or brand outline. */
function ActionButton({
  icon,
  children,
  primary = false
}: {
  icon?: ReactNode
  children: ReactNode
  primary?: boolean
}) {
  return (
    <span
      className={cn(
        'flex w-full items-center justify-center rounded-full px-8 py-3 text-[16px] font-semibold leading-6',
        primary ? 'text-white' : 'border bg-transparent'
      )}
      style={
        primary
          ? { backgroundColor: BRAND }
          : { borderColor: BRAND, color: BRAND }
      }
    >
      {icon && <span className="mr-2 inline-flex">{icon}</span>}
      {children}
    </span>
  )
}

/** The translucent circular X of the app's ad screens (`AdCloseButton`). */
function CloseButton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn('grid h-9 w-9 place-items-center rounded-full bg-black/45 text-white', className)}
    >
      <X size={20} />
    </span>
  )
}

/** The full-screen modal of a promo code or a partner (`AdDetailScreen`). `app_screen` has none. */
function DetailView({ data }: { data: AdPreviewData }) {
  const light = data.tone === 'light'
  const isPromo = data.type === 'promo_code'
  const sponsor = data.type === 'partner' ? data.sponsor : null
  const hasWebsite = !!sponsor?.website.trim()
  return (
    <div className="absolute inset-0 flex flex-col bg-white" style={{ color: INK }}>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <div
          className="relative w-full"
          style={{ aspectRatio: data.imageRatio, backgroundColor: cardBackground(data) }}
        >
          {data.imageUrl ? (
            <img src={data.imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <div
              className="absolute inset-0 grid place-items-center opacity-30"
              style={{ color: light ? '#fff' : INK }}
            >
              <ImageIcon size={44} />
            </div>
          )}
        </div>

        <div className="px-5 pt-5">
          {sponsor && (
            <div className="mb-[14px] flex items-center gap-[10px]">
              {sponsor.logoUrl && (
                <SponsorLogo sponsor={sponsor} size={36} className="border border-gray-200" />
              )}
              <span className="min-w-0 truncate text-[15px] font-medium">
                {textOf(sponsor.name, 'Patrocinador')}
              </span>
              <span
                className="inline-flex items-center rounded-full px-2 py-[3px] text-[11px] font-medium leading-none"
                style={{ backgroundColor: '#f3f4f6', color: MUTED }}
              >
                {AD_SPONSORED_LABEL}
              </span>
            </div>
          )}
          <h3 className="text-[22px] font-bold leading-7">
            {textOf(data.title, 'O título aparece aqui')}
          </h3>
          {data.subtitle.trim() && (
            <p className="mt-1.5 text-[15px] leading-[21px]" style={{ color: MUTED }}>
              {data.subtitle}
            </p>
          )}

          {isPromo && (
            <div className="mt-5">
              <div
                className="flex items-center justify-center rounded-2xl border-[1.5px] border-dashed py-[18px]"
                style={{ borderColor: BRAND, backgroundColor: '#fef2f2' }}
              >
                <span className="text-[28px] font-bold tracking-[4px]" style={{ color: BRAND }}>
                  {textOf(data.promoCode, '——')}
                </span>
              </div>
              <p className="mt-2 text-center text-[13px]" style={{ color: MUTED }}>
                Toque longo para copiar
              </p>
              {data.validUntil && (
                <p className="mt-1 text-center text-[13px] font-medium">{data.validUntil}</p>
              )}
            </div>
          )}

          <p className="mt-5 line-clamp-6 whitespace-pre-line text-[15px] leading-[22px] text-gray-700">
            {textOf(data.body, 'O texto do anúncio aparece aqui, por baixo do título.')}
          </p>
        </div>

        <CloseButton className="absolute right-4 top-[52px]" />
      </div>

      <div className="flex shrink-0 flex-col gap-[10px] border-t border-gray-100 bg-white px-5 pb-8 pt-[14px]">
        {isPromo ? (
          <>
            <ActionButton primary>Aplicar na próxima corrida</ActionButton>
            <ActionButton>Fechar</ActionButton>
          </>
        ) : (
          sponsor && (
            <>
              {hasWebsite && (
                <ActionButton primary icon={<Globe size={20} />}>
                  Visitar site
                </ActionButton>
              )}
              {sponsor.whatsapp.trim() && (
                <ActionButton icon={<MessageCircle size={20} />}>WhatsApp</ActionButton>
              )}
              {sponsor.phone.trim() && (
                <ActionButton icon={<Phone size={20} />}>Ligar</ActionButton>
              )}
            </>
          )
        )}
      </div>
    </div>
  )
}

/**
 * The story viewer (`AdStoryScreen`): a segmented progress bar, the sponsor's
 * name (or the title) with its logo when there is one, the close button, and
 * the final action on the LAST slide only.
 */
function StoryView({ data }: { data: AdPreviewData }) {
  const slides = data.slides
  const [index, setIndex] = useState(0)
  const last = Math.max(0, slides.length - 1)
  const current = Math.min(index, last)
  const slide = slides[current]
  const count = Math.max(1, slides.length)
  const showCta = current === last && !!data.endCtaKind
  const header = data.sponsor?.name.trim() || textOf(data.title, 'O título aparece aqui')

  return (
    <div className="absolute inset-0 overflow-hidden bg-black text-white">
      {slide?.url ? (
        <img src={slide.url} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <div className="absolute inset-0 grid place-items-center text-white/30">
          <ImageIcon size={48} />
        </div>
      )}

      <div className="absolute inset-x-3 top-[52px] z-10" aria-hidden="true">
        <div className="flex gap-1">
          {Array.from({ length: count }, (_, i) => (
            <span key={i} className="h-[3px] flex-1 overflow-hidden rounded-sm bg-white/35">
              <span
                className="block h-full rounded-sm bg-white"
                style={{ width: i < current ? '100%' : i === current ? '45%' : '0%' }}
              />
            </span>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between">
          <span className="flex min-w-0 items-center gap-2">
            {data.sponsor?.logoUrl && <SponsorLogo sponsor={data.sponsor} />}
            <span className="truncate text-[15px] font-medium">{header}</span>
          </span>
          <CloseButton />
        </div>
      </div>

      {/* Tap areas: left goes back, right goes on, like a story. */}
      <button
        type="button"
        aria-label="Diapositivo anterior"
        className="absolute inset-y-28 left-0 z-10 w-1/3"
        onClick={() => setIndex(Math.max(0, current - 1))}
      />
      <button
        type="button"
        aria-label="Diapositivo seguinte"
        className="absolute inset-y-28 right-0 z-10 w-2/3"
        onClick={() => setIndex(Math.min(last, current + 1))}
      />

      {showCta && (
        <div className="absolute inset-x-5 bottom-14 z-20">
          <ActionButton primary>{textOf(data.ctaLabel, 'Botão')}</ActionButton>
        </div>
      )}
    </div>
  )
}

/**
 * The live preview of an ad inside a phone. Switch between the card in the
 * home carousel and what opens when it is tapped: the detail (promo code,
 * partner), or the story viewer. An `app_screen` ad opens no view at all: the
 * app goes straight to the target, so there is a caption instead of a toggle.
 */
export function AdPhonePreview({
  data,
  className
}: {
  data: AdPreviewData
  className?: string
}) {
  const isStory = data.type === 'story'
  const hasView = data.type !== 'app_screen'
  const [view, setView] = useState<View>('card')
  const openView: View = isStory ? 'story' : 'detail'
  const shown: View = view === 'card' || !hasView ? 'card' : openView
  const { ref, scale } = useFitScale()

  return (
    <div className={cn('flex w-full flex-col items-center gap-3', className)}>
      {hasView && (
        <div className="flex w-full justify-center">
          <Segmented<View>
            label="Ver como"
            value={shown}
            onChange={setView}
            options={[
              { value: 'card', label: 'Cartão' },
              { value: openView, label: isStory ? 'História' : 'Detalhe' }
            ]}
          />
        </div>
      )}
      <div
        ref={ref}
        className="w-full max-w-[360px]"
        style={{ height: PHONE_H * scale }}
      >
        <div
          role="group"
          aria-label="Pré-visualização do anúncio num telemóvel"
          className="rounded-[48px] bg-[#111827] p-2 shadow-2xl ring-1 ring-black/10"
          style={{
            width: PHONE_W,
            height: PHONE_H,
            transform: `scale(${scale})`,
            transformOrigin: 'top left'
          }}
        >
          <div className="relative h-full w-full overflow-hidden rounded-[40px] bg-white">
            <span
              aria-hidden="true"
              className="absolute left-1/2 top-2.5 z-30 h-[22px] w-24 -translate-x-1/2 rounded-full bg-black"
            />
            {shown === 'card' && <HomeView data={data} />}
            {shown === 'detail' && <DetailView data={data} />}
            {shown === 'story' && <StoryView data={data} />}
            <StatusBar onDark={shown === 'story' || (shown === 'detail' && !!data.imageUrl)} />
            {shown === 'card' && <TabBar />}
          </div>
        </div>
      </div>
      {!hasView && (
        <p className="text-center text-[12px] text-gray-500 dark:text-gray-400">
          Ao tocar, abre: {data.targetLabel || '—'}
        </p>
      )}
    </div>
  )
}
