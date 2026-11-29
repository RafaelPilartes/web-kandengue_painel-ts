/**
 * Resizes an image in the browser to an exact size ("cover": scaled to fill and
 * cropped from the centre), as WebP, under a byte limit. Used for the images of
 * ads, whose sizes the lib fixes in `AD_IMAGE_SPECS`.
 */

/** Quality tried first, then lowered step by step until the file fits. */
export const WEBP_QUALITY_STEPS = [0.85, 0.75, 0.65, 0.55, 0.45, 0.35, 0.25] as const

/** The biggest source file read at all: the canvas decodes it in memory. */
export const MAX_SOURCE_BYTES = 15 * 1024 * 1024

export interface ImageTarget {
  width: number
  height: number
  maxBytes: number
}

export interface CoverCrop {
  /** The region of the source that fills the target. */
  sx: number
  sy: number
  sw: number
  sh: number
}

/**
 * The centred region of the source with the target's aspect ratio. The browser
 * scales it to the target when drawing, so nothing is stretched.
 */
export function coverCrop(
  srcWidth: number,
  srcHeight: number,
  dstWidth: number,
  dstHeight: number
): CoverCrop {
  const srcRatio = srcWidth / srcHeight
  const dstRatio = dstWidth / dstHeight
  if (srcRatio > dstRatio) {
    // Wider than the target: crop the sides.
    const sw = srcHeight * dstRatio
    return { sx: (srcWidth - sw) / 2, sy: 0, sw, sh: srcHeight }
  }
  // Taller than the target (or equal): crop top and bottom.
  const sh = srcWidth / dstRatio
  return { sx: 0, sy: (srcHeight - sh) / 2, sw: srcWidth, sh }
}

/** True when the source has fewer pixels than the target on either side. */
export function isUpscaled(
  srcWidth: number,
  srcHeight: number,
  target: Pick<ImageTarget, 'width' | 'height'>
): boolean {
  const crop = coverCrop(srcWidth, srcHeight, target.width, target.height)
  return crop.sw < target.width || crop.sh < target.height
}

/** Why a file cannot be used, or null when it can be read. Texts are for the admin. */
export function rejectSource(file: { type: string; size: number }): string | null {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml')
    return 'Escolha uma imagem (JPG, PNG ou WebP).'
  if (file.size > MAX_SOURCE_BYTES)
    return 'A imagem é demasiado grande (máximo 15 MB).'
  return null
}

export class ImageTooHeavyError extends Error {
  // Declared by hand: `erasableSyntaxOnly` rejects parameter properties.
  readonly maxBytes: number

  constructor(maxBytes: number) {
    super(`Image does not fit in ${maxBytes} bytes at the lowest quality.`)
    this.name = 'ImageTooHeavyError'
    this.maxBytes = maxBytes
  }
}

/**
 * Encodes with the highest quality that fits `maxBytes`, lowering it a step at
 * a time. `encode` returns null when the browser cannot encode (it is passed
 * in so the stepping is testable without a canvas).
 */
export async function encodeUnderLimit(
  encode: (quality: number) => Promise<Blob | null>,
  maxBytes: number,
  steps: readonly number[] = WEBP_QUALITY_STEPS
): Promise<{ blob: Blob; quality: number }> {
  for (const quality of steps) {
    const blob = await encode(quality)
    if (!blob) throw new Error('O navegador não conseguiu gerar a imagem.')
    if (blob.size <= maxBytes) return { blob, quality }
  }
  throw new ImageTooHeavyError(maxBytes)
}

export interface ResizedImage {
  blob: Blob
  width: number
  height: number
  bytes: number
  quality: number
  /** The source was smaller than the target, so it was enlarged. */
  upscaled: boolean
  /** The size of the file the admin chose. */
  sourceWidth: number
  sourceHeight: number
}

/** Browser only: needs `createImageBitmap` and a canvas. */
export async function resizeToWebp(
  file: File | Blob,
  target: ImageTarget
): Promise<ResizedImage> {
  const bitmap = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    canvas.width = target.width
    canvas.height = target.height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('O navegador não consegue processar imagens.')
    context.imageSmoothingQuality = 'high'
    const { sx, sy, sw, sh } = coverCrop(
      bitmap.width,
      bitmap.height,
      target.width,
      target.height
    )
    context.drawImage(bitmap, sx, sy, sw, sh, 0, 0, target.width, target.height)

    const { blob, quality } = await encodeUnderLimit(
      q => new Promise(resolve => canvas.toBlob(resolve, 'image/webp', q)),
      target.maxBytes
    )
    // A browser that cannot encode WebP falls back to PNG without saying so.
    if (blob.type !== 'image/webp')
      throw new Error('Este navegador não gera imagens WebP. Use outro navegador.')

    return {
      blob,
      width: target.width,
      height: target.height,
      bytes: blob.size,
      quality,
      upscaled: isUpscaled(bitmap.width, bitmap.height, target),
      sourceWidth: bitmap.width,
      sourceHeight: bitmap.height
    }
  } finally {
    bitmap.close()
  }
}

/** "148 KB" / "1,2 MB". */
export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`
}
