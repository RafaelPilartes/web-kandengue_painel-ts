import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { ChevronLeft, ChevronRight, ExternalLink, FileText, ZoomIn, ZoomOut } from 'lucide-react'

import { AppModal } from '@/components/modal/AppModal'
import { cn } from '@/lib/tailwind-merge'

export interface MediaItem {
  url: string
  /** Shown under the thumbnail and in the viewer: "Viatura", "Seguro", "Comprovativo". */
  label: string
  /** 'pdf' (or a url ending in .pdf) shows a file tile that opens in a new tab. Default 'image'. */
  kind?: 'image' | 'pdf'
  /** Optional badge on the thumbnail (e.g. the document's status). */
  badge?: ReactNode
}

const isPdf = (item: MediaItem) =>
  item.kind === 'pdf' || (item.kind === undefined && /\.pdf($|[?#])/i.test(item.url))

const thumbSize = {
  md: 'h-24 w-32',
  lg: 'h-40 w-56 sm:h-48 sm:w-72'
} as const

/** Column width, so a long label truncates instead of widening its tile. */
const columnWidth = { md: 'w-32', lg: 'w-56 sm:w-72' } as const

/**
 * Thumbnails plus a full-screen viewer for the images. Built on `AppModal`
 * so the focus trap, Esc and scroll lock are the shell's. PDFs never open the
 * viewer: they are a link to the original in a new tab.
 */
export function MediaGallery({
  items,
  size = 'md',
  emptyLabel = 'Sem fotos nem documentos submetidos'
}: {
  items: MediaItem[]
  /** 'lg' for a single proof that must be read. Default 'md' (128×96). */
  size?: 'md' | 'lg'
  emptyLabel?: string
}) {
  const images = items.filter(item => !isPdf(item))
  const [index, setIndex] = useState<number | null>(null)

  if (items.length === 0) {
    return <p className="text-sm text-gray-500 dark:text-gray-400">{emptyLabel}</p>
  }

  return (
    <>
      <ul className="flex flex-wrap gap-3">
        {items.map((item, position) => {
          const pdf = isPdf(item)
          const tile = (
            <>
              <span
                className={cn(
                  'relative flex items-center justify-center overflow-hidden rounded-lg border border-gray-200 bg-gray-100 dark:border-gray-700 dark:bg-gray-800',
                  thumbSize[size]
                )}
              >
                {pdf ? (
                  <FileText size={32} aria-hidden className="text-gray-500 dark:text-gray-400" />
                ) : (
                  <img
                    src={item.url}
                    alt={item.label}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                )}
                {item.badge && (
                  <span className="absolute left-1.5 top-1.5">{item.badge}</span>
                )}
              </span>
              <span className="mt-1 block max-w-full truncate text-xs text-gray-600 dark:text-gray-300">
                {item.label}
                {pdf && ' (PDF)'}
              </span>
            </>
          )
          const focus =
            'rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-baseBgDark'
          return (
            <li key={`${item.url}-${position}`} className={cn('max-w-full', columnWidth[size])}>
              {pdf ? (
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Abrir ${item.label} (PDF) num novo separador`}
                  className={cn('block', focus)}
                >
                  {tile}
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => setIndex(images.indexOf(item))}
                  aria-label={`Ampliar ${item.label}`}
                  className={cn('block w-full', focus)}
                >
                  {tile}
                </button>
              )}
            </li>
          )
        })}
      </ul>

      {index !== null && images[index] && (
        <MediaViewer
          images={images}
          index={index}
          onIndex={setIndex}
          onClose={() => setIndex(null)}
        />
      )}
    </>
  )
}

function MediaViewer({
  images,
  index,
  onIndex,
  onClose
}: {
  images: MediaItem[]
  index: number
  onIndex: (index: number) => void
  onClose: () => void
}) {
  const [zoomed, setZoomed] = useState(false)
  const item = images[index]
  const hasPrev = index > 0
  const hasNext = index < images.length - 1

  const go = (to: number) => {
    setZoomed(false)
    onIndex(to)
  }

  // Arrows move between images and stop at the ends. Esc is the modal's.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft' && hasPrev) go(index - 1)
      else if (event.key === 'ArrowRight' && hasNext) go(index + 1)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, hasPrev, hasNext])

  const arrow =
    'absolute top-1/2 z-10 -translate-y-1/2 rounded-full bg-black/60 p-2 text-white transition-colors hover:bg-black/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:hidden'

  return (
    <AppModal
      isOpen
      onClose={onClose}
      title={item.label}
      variant="center"
      size="xl"
      className="h-[min(92vh,60rem)] max-h-[92vh] max-w-6xl"
      footer={
        <>
          <p aria-live="polite" className="mr-auto text-sm text-gray-600 dark:text-gray-300">
            {index + 1} de {images.length}
          </p>
          <button
            type="button"
            onClick={() => setZoomed(z => !z)}
            className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-800 hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200 dark:border-gray-600 dark:text-gray-100 dark:hover:bg-gray-700"
          >
            {zoomed ? <ZoomOut size={16} aria-hidden /> : <ZoomIn size={16} aria-hidden />}
            {zoomed ? 'Ajustar ao ecrã' : 'Tamanho real'}
          </button>
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-800 hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200 dark:border-gray-600 dark:text-gray-100 dark:hover:bg-gray-700"
          >
            <ExternalLink size={16} aria-hidden />
            Abrir original
          </a>
        </>
      }
    >
      <div className="relative -mx-6 -my-5 h-[calc(100%+2.5rem)] min-h-[50vh] bg-gray-950">
        <button
          type="button"
          onClick={() => go(index - 1)}
          disabled={!hasPrev}
          aria-label="Imagem anterior"
          className={cn(arrow, 'left-3')}
        >
          <ChevronLeft size={24} aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => go(index + 1)}
          disabled={!hasNext}
          aria-label="Imagem seguinte"
          className={cn(arrow, 'right-3')}
        >
          <ChevronRight size={24} aria-hidden />
        </button>

        <div className="flex h-full max-h-[calc(92vh-9rem)] items-center justify-center overflow-auto">
          <img
            key={item.url}
            src={item.url}
            alt={item.label}
            onClick={() => setZoomed(z => !z)}
            className={cn(
              'select-none',
              zoomed
                ? 'm-auto max-h-none max-w-none cursor-zoom-out'
                : 'max-h-full max-w-full cursor-zoom-in object-contain'
            )}
          />
        </div>
      </div>
    </AppModal>
  )
}

export default MediaGallery
