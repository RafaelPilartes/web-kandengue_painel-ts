import { useEffect, useId, useRef, useState, type DragEvent } from 'react'
import { ImagePlus, Loader2, RefreshCw, Trash2, X } from 'lucide-react'
import { AD_IMAGE_SPECS } from '@rafaelpilartes/kandengue-shared/constants'
import type { AdImageKind } from '@rafaelpilartes/kandengue-shared/types'
import type { AdImage } from '@rafaelpilartes/kandengue-shared/interfaces'
import { Button } from '@/components/ui/button'
import { fieldLabel } from '@/components/ui/field'
import { cn } from '@/lib/tailwind-merge'
import { useFileUploadViewModel } from '@/viewModels/FileUploadViewModel'
import {
  ImageTooHeavyError,
  formatBytes,
  rejectSource,
  resizeToWebp
} from '@/utils/imageResize'

const SHAPE: Record<AdImageKind, string> = {
  card: 'aspect-[2/1] w-full max-w-[22rem]',
  slide: 'aspect-[9/16] w-28',
  logo: 'aspect-square w-24'
}

const KIND_HINT: Record<AdImageKind, string> = {
  card: 'Fica em 1200×600 px (2:1). O que não couber é cortado ao centro.',
  slide: 'Fica em 1080×1920 px (9:16). O que não couber é cortado ao centro.',
  logo: 'Fica em 256×256 px, quadrado. Use um logótipo com margem à volta.'
}

/**
 * Upload of one ad image. The browser resizes it to exactly the size the lib
 * fixes for its kind (`AD_IMAGE_SPECS`), cropping from the centre, encodes it
 * as WebP under the byte limit, and only then uploads it to
 * `ads/{storageKey}/{kind}_{timestamp}.webp`.
 *
 * A replaced image is not deleted from Storage: the saved ad may still point
 * to it until the form is saved, and an orphan costs less than a broken ad.
 */
export function AdImageUploader({
  kind,
  storageKey,
  label,
  hint,
  value,
  onChange,
  error,
  required,
  className
}: {
  kind: AdImageKind
  /** The ad id on edit, or the id generated when the create form opened. */
  storageKey: string
  label: string
  hint?: string
  value: AdImage | null
  onChange: (image: AdImage | null) => void
  error?: string
  required?: boolean
  className?: string
}) {
  const inputId = useId()
  const messageId = `${inputId}-msg`
  const spec = AD_IMAGE_SPECS[kind]
  const upload = useFileUploadViewModel()
  const [phase, setPhase] = useState<'idle' | 'processing' | 'uploading'>('idle')
  const [problem, setProblem] = useState<string>()
  const [notice, setNotice] = useState<string>()
  const [lastSize, setLastSize] = useState<{ url: string; bytes: number }>()
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  // Set when the admin cancels or the component goes away: the answer of an
  // upload that was cancelled must not be written into the form.
  const cancelled = useRef(false)
  const cancelUpload = upload.cancelUpload

  useEffect(
    () => () => {
      cancelled.current = true
      cancelUpload()
    },
    [cancelUpload]
  )

  const busy = phase !== 'idle'

  async function handleFile(file: File | undefined) {
    if (!file || busy) return
    setProblem(undefined)
    setNotice(undefined)
    const rejection = rejectSource(file)
    if (rejection) {
      setProblem(rejection)
      return
    }
    cancelled.current = false
    try {
      setPhase('processing')
      const resized = await resizeToWebp(file, spec)
      if (cancelled.current) return
      setPhase('uploading')
      const result = await upload.uploadWithProgress(resized.blob, {
        path: `ads/${storageKey}/${kind}_${Date.now()}.webp`,
        metadata: { contentType: 'image/webp' }
      })
      if (cancelled.current) return
      onChange({
        url: result.url,
        path: result.path,
        width: resized.width,
        height: resized.height
      })
      setLastSize({ url: result.url, bytes: resized.bytes })
      if (resized.upscaled)
        setNotice(
          `A imagem original tem ${resized.sourceWidth}×${resized.sourceHeight} px, menos do que ${spec.width}×${spec.height} px: pode ficar pouco nítida.`
        )
    } catch (err) {
      if (cancelled.current) return
      setProblem(
        err instanceof ImageTooHeavyError
          ? `A imagem continua acima de ${formatBytes(spec.maxBytes)} mesmo comprimida. Experimente uma imagem mais simples.`
          : err instanceof Error && err.message
            ? err.message
            : 'Não foi possível carregar a imagem. Tente outra vez.'
      )
    } finally {
      setPhase('idle')
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const onDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault()
    setDragging(false)
    void handleFile(event.dataTransfer.files?.[0])
  }

  const cancel = () => {
    cancelled.current = true
    cancelUpload()
    setPhase('idle')
    setProblem(undefined)
  }

  const message = problem ?? error
  const size =
    value && lastSize?.url === value.url ? ` · ${formatBytes(lastSize.bytes)}` : ''

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <span className={fieldLabel} id={`${inputId}-label`}>
        {label}
        {required && (
          <>
            <span aria-hidden="true" className="ml-0.5 text-primary-300">
              *
            </span>
            <span className="sr-only"> (obrigatório)</span>
          </>
        )}
      </span>

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        aria-labelledby={`${inputId}-label`}
        aria-describedby={message || hint ? messageId : undefined}
        aria-invalid={!!message}
        disabled={busy}
        onChange={e => void handleFile(e.target.files?.[0])}
      />

      {busy ? (
        <div
          className={cn(
            'flex flex-col items-center justify-center gap-2 rounded-lg border border-gray-300 bg-gray-50 p-3 text-center dark:border-gray-600 dark:bg-gray-800/50',
            SHAPE[kind]
          )}
        >
          <Loader2 size={20} className="animate-spin text-primary-300" aria-hidden="true" />
          <p className="text-xs text-gray-600 dark:text-gray-300" role="status">
            {phase === 'processing'
              ? 'A preparar a imagem…'
              : `A enviar… ${upload.progress}%`}
          </p>
          {phase === 'uploading' && (
            <div
              role="progressbar"
              aria-label="Progresso do envio"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={upload.progress}
              className="h-1.5 w-3/4 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700"
            >
              <div
                className="h-full rounded-full bg-primary-200 transition-[width]"
                style={{ width: `${upload.progress}%` }}
              />
            </div>
          )}
          <Button variant="ghost" size="sm" icon={<X size={14} aria-hidden="true" />} onClick={cancel}>
            Cancelar
          </Button>
        </div>
      ) : value ? (
        <div className="flex flex-wrap items-end gap-3">
          <img
            src={value.url}
            alt={`${label}: imagem carregada`}
            className={cn(
              'rounded-lg border border-gray-200 bg-gray-100 object-cover dark:border-gray-700 dark:bg-gray-800',
              SHAPE[kind]
            )}
          />
          <div className="flex flex-col items-start gap-2">
            <p className="text-xs text-gray-600 dark:text-gray-300">
              {value.width}×{value.height} px{size}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                icon={<RefreshCw size={14} aria-hidden="true" />}
                onClick={() => inputRef.current?.click()}
              >
                Substituir
              </Button>
              <Button
                variant="ghost"
                size="sm"
                icon={<Trash2 size={14} aria-hidden="true" />}
                onClick={() => {
                  onChange(null)
                  setNotice(undefined)
                }}
              >
                Remover
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <label
          htmlFor={inputId}
          onDragOver={e => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn(
            'flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed p-3 text-center transition-colors',
            'focus-within:ring-2 focus-within:ring-primary-200',
            dragging
              ? 'border-primary-200 bg-primary-50 dark:bg-primary-900/30'
              : 'border-gray-300 bg-gray-50 hover:border-primary-200 hover:bg-primary-50/50 dark:border-gray-600 dark:bg-gray-800/50 dark:hover:bg-primary-900/20',
            message && 'border-red-500',
            SHAPE[kind]
          )}
        >
          <ImagePlus size={22} className="text-gray-500 dark:text-gray-400" aria-hidden="true" />
          <span className="text-sm font-medium text-gray-700 dark:text-gray-200">
            Escolher imagem
          </span>
          <span className="text-xs text-gray-500 dark:text-gray-400">
            ou largue o ficheiro aqui
          </span>
        </label>
      )}

      {message ? (
        <p id={messageId} role="alert" className="text-xs text-red-600 dark:text-red-400">
          {message}
        </p>
      ) : (
        <p id={messageId} className="text-xs text-gray-500 dark:text-gray-400">
          {notice ?? hint ?? KIND_HINT[kind]}
        </p>
      )}
    </div>
  )
}
