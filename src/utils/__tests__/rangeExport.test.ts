import { describe, it, expect, vi } from 'vitest'
import { collectAllPages } from '../rangeExport'

/** A fake cursor list of `total` rows, `size` per page. */
function fakeList(total: number, size: number) {
  const calls: (string | undefined)[] = []
  const fetchPage = async (after: string | undefined) => {
    calls.push(after)
    const start = after ? Number(after) : 0
    const end = Math.min(start + size, total)
    return {
      data: Array.from({ length: end - start }, (_, i) => start + i),
      pagination: { hasMore: end < total, cursor: String(end) }
    }
  }
  return { fetchPage, calls }
}

describe('collectAllPages', () => {
  it('stops when hasMore is false', async () => {
    const { fetchPage, calls } = fakeList(450, 200)
    const out = await collectAllPages({ fetchPage })
    expect(out.rows).toHaveLength(450)
    expect(out.truncated).toBe(false)
    expect(calls).toEqual([undefined, '200', '400'])
  })

  it('reports progress after every page', async () => {
    const { fetchPage } = fakeList(450, 200)
    const onProgress = vi.fn()
    await collectAllPages({ fetchPage, onProgress })
    expect(onProgress.mock.calls.map(c => c[0])).toEqual([200, 400, 450])
  })

  it('cuts at the cap and says it was truncated', async () => {
    const { fetchPage, calls } = fakeList(1000, 200)
    const out = await collectAllPages({ fetchPage, cap: 500 })
    expect(out.rows).toHaveLength(500)
    expect(out.truncated).toBe(true)
    expect(calls).toHaveLength(3)
  })

  it('is not truncated when the list ends exactly at the cap', async () => {
    const { fetchPage } = fakeList(400, 200)
    const out = await collectAllPages({ fetchPage, cap: 400 })
    expect(out.rows).toHaveLength(400)
    expect(out.truncated).toBe(false)
  })

  it('returns nothing for an empty list', async () => {
    const { fetchPage } = fakeList(0, 200)
    const out = await collectAllPages({ fetchPage })
    expect(out).toEqual({ rows: [], truncated: false })
  })
})
