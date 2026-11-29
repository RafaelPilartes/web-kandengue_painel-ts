import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import {
  Battery,
  Bell,
  Bike,
  Car,
  Clock,
  Copy,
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
 * 2:1, radius 20, full-bleed image on `bg_color`, a dark scrim for the light
 * text tone, 16 padding, pill button at the bottom left.
 *
 * The phone is always light, whatever the panel's theme: it is a picture of
 * the app, not part of the panel. So nothing in here uses `dark:` classes and
 * every text sets its own colour.
 */

const BRAND = '#e0212d'
const PHONE_W = 360
const PHONE_H = 740
const CARD_W = 296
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

/** The "Patrocinado" chip, the same on the card and in the detail. */
function SponsoredChip({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full bg-black/45 px-2 py-[3px] text-[11px] font-semibold leading-none text-white',
        className
      )}
    >
      {AD_SPONSORED_LABEL}
    </span>
  )
}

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
  return (
    <span
      className={cn(
        'grid shrink-0 place-items-center overflow-hidden rounded-full bg-white text-[13px] font-bold shadow-sm',
        className
      )}
      style={{ width: size, height: size, color: INK }}
    >
      {sponsor.logoUrl ? (
        <img src={sponsor.logoUrl} alt="" className="h-full w-full object-contain p-1" />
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
      {light && (
        <div
          className="absolute inset-0"
          style={{ background: CARD_SCRIM }}
        />
      )}

      {data.type === 'partner' && (
        <>
          <SponsoredChip className="absolute left-3 top-3" />
          {data.sponsor && (
            <SponsorLogo sponsor={data.sponsor} className="absolute right-3 top-3" />
          )}
        </>
      )}
      {data.type === 'story' && (
        <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/45 px-2 py-[3px] text-[11px] font-semibold leading-none text-white">
          <Play size={9} fill="currentColor" aria-hidden="true" />
          História
        </span>
      )}

      <div className="absolute inset-0 flex flex-col justify-end p-4" style={{ color: ink }}>
        <p className="line-clamp-2 text-[18px] font-bold leading-[22px]">
          {textOf(data.title, 'O título aparece aqui')}
        </p>
        {data.subtitle.trim() && (
          <p className="mt-0.5 line-clamp-1 text-[14px] leading-5 opacity-[0.85]">
            {data.subtitle}
          </p>
        )}
        <span
          className="mt-2 inline-flex self-start rounded-full px-[14px] py-2 text-[13px] font-semibold leading-none"
          style={pill}
        >
          {textOf(data.ctaLabel, 'Botão')}
        </span>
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

      <div className="mt-2.5 flex gap-3 overflow-hidden pl-4">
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
        'inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl px-4 text-[14px] font-semibold',
        primary ? 'text-white' : 'border border-gray-200 bg-white'
      )}
      style={primary ? { backgroundColor: BRAND } : { color: INK }}
    >
      {icon}
      {children}
    </span>
  )
}

/** The full-screen modal an ad opens (promo, screen or partner). */
function DetailView({ data }: { data: AdPreviewData }) {
  const light = data.tone === 'light'
  return (
    <div className="absolute inset-0 overflow-hidden bg-white" style={{ color: INK }}>
      <div
        className="relative h-[230px] w-full"
        style={{ backgroundColor: cardBackground(data) }}
      >
        {data.imageUrl ? (
          <img src={data.imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div className="absolute inset-0 grid place-items-center opacity-30" style={{ color: light ? '#fff' : INK }}>
            <ImageIcon size={44} />
          </div>
        )}
        <div
          className="absolute inset-x-0 top-0 h-24"
          style={{ background: 'linear-gradient(to bottom, rgba(0,0,0,0.35), rgba(0,0,0,0))' }}
        />
        <span className="absolute right-4 top-11 grid h-8 w-8 place-items-center rounded-full bg-white/90 shadow">
          <X size={16} aria-hidden="true" />
        </span>
      </div>

      <div className="-mt-5 rounded-t-[24px] bg-white px-5 pt-5">
        {data.type === 'partner' && data.sponsor && (
          <div className="mb-3 flex items-center gap-2">
            <SponsorLogo sponsor={data.sponsor} size={28} className="border border-gray-200" />
            <span className="text-[13px] font-semibold">{textOf(data.sponsor.name, 'Patrocinador')}</span>
            <SponsoredChip />
          </div>
        )}
        <h3 className="text-[22px] font-bold leading-7">
          {textOf(data.title, 'O título aparece aqui')}
        </h3>
        {data.subtitle.trim() && (
          <p className="mt-1 text-[14px] leading-5 text-gray-500">{data.subtitle}</p>
        )}
        <p className="mt-3 line-clamp-6 whitespace-pre-line text-[14px] leading-[22px] text-gray-600">
          {textOf(data.body, 'O texto do anúncio aparece aqui, por baixo do título.')}
        </p>
      </div>

      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-3 px-5 pb-8">
        {data.type === 'promo_code' && (
          <>
            <div
              className="flex items-center justify-between rounded-2xl border border-dashed px-4 py-3"
              style={{ borderColor: `${BRAND}66`, backgroundColor: `${BRAND}0d` }}
            >
              <span>
                <span className="block text-[11px] font-medium uppercase tracking-wide text-gray-500">
                  Código
                </span>
                <span className="font-mono text-[20px] font-bold tracking-[0.12em]">
                  {textOf(data.promoCode, '——')}
                </span>
              </span>
              <Copy size={18} className="text-gray-500" aria-hidden="true" />
            </div>
            <div className="flex">
              <ActionButton primary>Aplicar na próxima corrida</ActionButton>
            </div>
          </>
        )}
        {data.type === 'app_screen' && (
          <>
            <div className="flex">
              <ActionButton primary>{textOf(data.ctaLabel, 'Botão')}</ActionButton>
            </div>
            {data.targetLabel && (
              <p className="text-center text-[12px] text-gray-500">Abre: {data.targetLabel}</p>
            )}
          </>
        )}
        {data.type === 'partner' && data.sponsor && (
          <div className="flex gap-2">
            {data.sponsor.website.trim() && (
              <ActionButton icon={<Globe size={16} />}>Visitar site</ActionButton>
            )}
            {data.sponsor.whatsapp.trim() && (
              <ActionButton icon={<MessageCircle size={16} />}>WhatsApp</ActionButton>
            )}
            {data.sponsor.phone.trim() && (
              <ActionButton icon={<Phone size={16} />}>Ligar</ActionButton>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

/** The story viewer: a segmented progress bar, the slide, and the final action. */
function StoryView({ data }: { data: AdPreviewData }) {
  const slides = data.slides
  const [index, setIndex] = useState(0)
  const last = Math.max(0, slides.length - 1)
  const current = Math.min(index, last)
  const slide = slides[current]
  const count = Math.max(1, slides.length)

  return (
    <div className="absolute inset-0 overflow-hidden bg-black text-white">
      {slide?.url ? (
        <img src={slide.url} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <div className="absolute inset-0 grid place-items-center text-white/30">
          <ImageIcon size={48} />
        </div>
      )}
      <div
        className="absolute inset-x-0 top-0 h-28"
        style={{ background: 'linear-gradient(to bottom, rgba(0,0,0,0.5), rgba(0,0,0,0))' }}
      />
      <div
        className="absolute inset-x-0 bottom-0 h-44"
        style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.6), rgba(0,0,0,0))' }}
      />

      <div className="absolute inset-x-3 top-11 z-10 flex gap-1" aria-hidden="true">
        {Array.from({ length: count }, (_, i) => (
          <span key={i} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/35">
            <span
              className="block h-full rounded-full bg-white"
              style={{ width: i < current ? '100%' : i === current ? '45%' : '0%' }}
            />
          </span>
        ))}
      </div>
      <div className="absolute inset-x-4 top-[58px] z-10 flex items-center justify-between">
        <span className="flex min-w-0 items-center gap-2">
          <span className="grid h-7 w-7 place-items-center rounded-full bg-white/90 text-[11px] font-bold" style={{ color: BRAND }}>
            K
          </span>
          <span className="truncate text-[13px] font-semibold">
            {textOf(data.title, 'O título aparece aqui')}
          </span>
        </span>
        <X size={18} aria-hidden="true" />
      </div>

      {/* Tap areas: left goes back, right goes on, like a story. */}
      <button
        type="button"
        aria-label="Diapositivo anterior"
        className="absolute inset-y-24 left-0 z-10 w-1/3"
        onClick={() => setIndex(Math.max(0, current - 1))}
      />
      <button
        type="button"
        aria-label="Diapositivo seguinte"
        className="absolute inset-y-24 right-0 z-10 w-2/3"
        onClick={() => setIndex(Math.min(last, current + 1))}
      />

      <div className="absolute inset-x-0 bottom-0 z-10 flex justify-center px-5 pb-9">
        <span
          className="inline-flex h-12 items-center rounded-full bg-white px-6 text-[14px] font-semibold"
          style={{ color: INK }}
        >
          {textOf(data.ctaLabel, 'Botão')}
        </span>
      </div>
    </div>
  )
}

/**
 * The live preview of an ad inside a phone. Switch between the card in the
 * home carousel and what opens when it is tapped: the detail, or for a story
 * the story viewer.
 */
export function AdPhonePreview({
  data,
  className
}: {
  data: AdPreviewData
  className?: string
}) {
  const isStory = data.type === 'story'
  const [view, setView] = useState<View>('card')
  // A story has no detail and the others have no story viewer.
  const openView: View = isStory ? 'story' : 'detail'
  const shown: View = view === 'card' ? 'card' : openView
  const { ref, scale } = useFitScale()

  return (
    <div className={cn('flex w-full flex-col items-center gap-3', className)}>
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
    </div>
  )
}
