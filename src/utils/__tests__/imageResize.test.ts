import { describe, expect, it } from 'vitest'
import {
  ImageTooHeavyError,
  MAX_SOURCE_BYTES,
  WEBP_QUALITY_STEPS,
  coverCrop,
  encodeUnderLimit,
  formatBytes,
  isUpscaled,
  rejectSource
} from '../imageResize'

const blobOf = (bytes: number) => new Blob([new Uint8Array(bytes)])

describe('coverCrop', () => {
  it('crops the sides of a wider picture, from the centre', () => {
    // 4000x1000 into a 2:1 target: keep 2000x1000 from the middle.
    expect(coverCrop(4000, 1000, 1200, 600)).toEqual({ sx: 1000, sy: 0, sw: 2000, sh: 1000 })
  })

  it('crops top and bottom of a taller picture', () => {
    // 1000x1000 into 2:1: keep 1000x500 from the middle.
    expect(coverCrop(1000, 1000, 1200, 600)).toEqual({ sx: 0, sy: 250, sw: 1000, sh: 500 })
  })

  it('keeps everything when the ratio already matches', () => {
    expect(coverCrop(2400, 1200, 1200, 600)).toEqual({ sx: 0, sy: 0, sw: 2400, sh: 1200 })
  })

  it('handles a portrait target (stories, 9:16)', () => {
    const crop = coverCrop(3000, 2000, 1080, 1920)
    expect(crop.sh).toBe(2000)
    expect(crop.sw).toBeCloseTo(2000 * (1080 / 1920))
    expect(crop.sx).toBeCloseTo((3000 - crop.sw) / 2)
  })

  it('always has the target aspect ratio', () => {
    const { sw, sh } = coverCrop(1234, 777, 256, 256)
    expect(sw / sh).toBeCloseTo(1)
  })
})

describe('isUpscaled', () => {
  it('is true when the part kept has fewer pixels than the target', () => {
    expect(isUpscaled(800, 400, { width: 1200, height: 600 })).toBe(true)
  })
  it('is false for a bigger source', () => {
    expect(isUpscaled(3000, 1500, { width: 1200, height: 600 })).toBe(false)
  })
  it('counts the crop: a tall photo is short of width for a banner', () => {
    expect(isUpscaled(1000, 4000, { width: 1200, height: 600 })).toBe(true)
  })
})

describe('encodeUnderLimit', () => {
  it('uses the first quality when it fits', async () => {
    const tried: number[] = []
    const result = await encodeUnderLimit(async q => (tried.push(q), blobOf(100)), 1000)
    expect(tried).toEqual([WEBP_QUALITY_STEPS[0]])
    expect(result.quality).toBe(WEBP_QUALITY_STEPS[0])
  })

  it('steps the quality down until the file fits', async () => {
    const tried: number[] = []
    // Bigger at higher quality: 1000 bytes per 0.1 of quality.
    const result = await encodeUnderLimit(async q => (tried.push(q), blobOf(Math.round(q * 10000))), 5000)
    expect(result.blob.size).toBeLessThanOrEqual(5000)
    expect(tried.length).toBeGreaterThan(1)
    expect(tried).toEqual([...tried].sort((a, b) => b - a))
    expect(result.quality).toBe(0.45)
  })

  it('fails with a typed error when even the lowest quality is too big', async () => {
    const tried: number[] = []
    await expect(
      encodeUnderLimit(async q => (tried.push(q), blobOf(10_000)), 1000)
    ).rejects.toBeInstanceOf(ImageTooHeavyError)
    expect(tried).toEqual([...WEBP_QUALITY_STEPS])
  })

  it('fails when the browser cannot encode at all', async () => {
    await expect(encodeUnderLimit(async () => null, 1000)).rejects.toThrow(/navegador/)
  })
})

describe('rejectSource', () => {
  it('accepts raster images', () => {
    expect(rejectSource({ type: 'image/png', size: 1000 })).toBeNull()
    expect(rejectSource({ type: 'image/jpeg', size: 1000 })).toBeNull()
  })
  it('rejects what is not an image, and SVG', () => {
    expect(rejectSource({ type: 'application/pdf', size: 10 })).toMatch(/imagem/)
    expect(rejectSource({ type: '', size: 10 })).toMatch(/imagem/)
    expect(rejectSource({ type: 'image/svg+xml', size: 10 })).toMatch(/imagem/)
  })
  it('rejects a file over the source limit', () => {
    expect(rejectSource({ type: 'image/png', size: MAX_SOURCE_BYTES + 1 })).toMatch(/grande/)
  })
})

describe('formatBytes', () => {
  it('writes KB and MB', () => {
    expect(formatBytes(150 * 1024)).toBe('150 KB')
    expect(formatBytes(10)).toBe('1 KB')
    expect(formatBytes(1.5 * 1024 * 1024)).toBe('1,5 MB')
  })
})
