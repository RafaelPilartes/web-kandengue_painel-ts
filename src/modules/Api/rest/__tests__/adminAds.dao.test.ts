import { describe, it, expect, vi, beforeEach } from 'vitest'

const post = vi.fn()
const put = vi.fn()
const patch = vi.fn()
vi.mock('@/modules/Api/rest/Api.dao', () => ({
  default: { post, put, patch }
}))

const { AdminAdsDAO } = await import('@/modules/Api/rest/adminAds.dao')

const PAYLOAD = {
  type: 'app_screen' as const,
  status: 'draft' as const,
  internal_name: 'Moto',
  title: 'Peça uma moto',
  cta_label: 'Pedir',
  card_image: { url: 'https://i.test/a.webp', path: 'ads/k/card_1.webp', width: 1200, height: 600 },
  text_tone: 'light' as const,
  start_at: '2026-12-01T08:00:00.000Z',
  end_at: '2026-12-31T08:00:00.000Z',
  priority: 50,
  audience: {},
  target: 'ride_moto' as const
}

describe('AdminAdsDAO', () => {
  const dao = new AdminAdsDAO()

  beforeEach(() => {
    post.mockReset()
    put.mockReset()
    patch.mockReset()
  })

  it('creates on the collection and returns the new id', async () => {
    post.mockResolvedValue({ id: 'ad9' })
    await expect(dao.create(PAYLOAD)).resolves.toEqual({ id: 'ad9' })
    expect(post).toHaveBeenCalledWith('/api/v1/admin/ads', PAYLOAD)
  })

  it('edits by id in the path, with the whole body', async () => {
    put.mockResolvedValue({ id: 'ad9' })
    await expect(dao.update('ad9', PAYLOAD)).resolves.toBeUndefined()
    expect(put).toHaveBeenCalledWith('/api/v1/admin/ads/ad9', PAYLOAD)
  })

  it('changes the status on its own route, with only the status', async () => {
    patch.mockResolvedValue({})
    await dao.setStatus('ad9', 'paused')
    expect(patch).toHaveBeenCalledWith('/api/v1/admin/ads/ad9/status', { status: 'paused' })
  })

  it('encodes the id in the path', async () => {
    patch.mockResolvedValue({})
    await dao.setStatus('a/b c', 'active')
    expect(patch).toHaveBeenCalledWith('/api/v1/admin/ads/a%2Fb%20c/status', { status: 'active' })
  })

  it('lets the API error through untouched', async () => {
    const apiError = new Error('O código não existe.')
    post.mockRejectedValue(apiError)
    await expect(dao.create(PAYLOAD)).rejects.toBe(apiError)
  })
})
