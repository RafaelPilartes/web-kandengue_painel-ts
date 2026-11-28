// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

const projectSummary = vi.fn()
const taskCounts = vi.fn()

vi.mock('@/modules/Api/rest/work.dao', () => ({
  workDAO: { projectSummary, taskCounts }
}))

const { useProjectSummary, useWorkTaskCounts } = await import(
  '@/viewModels/WorkViewModel'
)

// One client for the whole file: a wrapper that builds its own on every render
// would throw the cache away each time the hook re-renders.
const client = new QueryClient({
  defaultOptions: { queries: { retry: false, gcTime: Infinity } }
})

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

describe('useProjectSummary', () => {
  beforeEach(() => {
    client.clear()
    projectSummary.mockReset()
    taskCounts.mockReset()
  })

  it('reports an error instead of looking like loading forever', async () => {
    projectSummary.mockRejectedValue(new Error('boom'))
    const { result } = renderHook(() => useProjectSummary('p1'), { wrapper })
    expect(result.current.isLoading).toBe(true)
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.isLoading).toBe(false)
    // No data: the page must not invent totals from the first page of tasks.
    expect(result.current.summary).toBeUndefined()
  })

  it('keeps null (old API) distinct from loading and from an error', async () => {
    projectSummary.mockResolvedValue(null)
    const { result } = renderHook(() => useProjectSummary('p1'), { wrapper })
    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(result.current.summary).toBeNull()
    expect(result.current.isError).toBe(false)
  })
})

describe('useWorkTaskCounts', () => {
  beforeEach(() => {
    client.clear()
    taskCounts.mockReset()
  })

  it('exposes the failure of the counts', async () => {
    taskCounts.mockRejectedValue(new Error('boom'))
    const { result } = renderHook(() => useWorkTaskCounts({}), { wrapper })
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.counts).toBeUndefined()
  })
})
