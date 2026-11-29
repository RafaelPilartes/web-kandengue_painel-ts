// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getPage = vi.fn()
const count = vi.fn()

vi.mock('@/domain/usecases/documentUseCase', () => ({
  documentUseCase: { executeGetPage: (o: unknown) => getPage(o), executeCount: (q: unknown) => count(q) }
}))

import { useDocumentsCount, useDocumentsList } from '../DocumentViewModel'

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
)

const doc = (id: string, status: string, type: string) => ({ id, status, type })

beforeEach(() => {
  vi.clearAllMocks()
  count.mockResolvedValue(3)
})

describe('useDocumentsList', () => {
  it('queries status + created_at desc, with a cursor, when there is no driver', async () => {
    getPage.mockResolvedValue({ data: [doc('a', 'pending', 'insurance')], pagination: { hasMore: false } })
    const { result } = renderHook(() => useDocumentsList({ status: 'pending' }), { wrapper })
    await waitFor(() => expect(result.current.items).toHaveLength(1))
    expect(getPage).toHaveBeenCalledWith({
      filters: { status: 'pending', type: undefined },
      orderDirection: 'desc',
      limit: 20,
      after: undefined
    })
  })

  it('adds the type to the server filter', async () => {
    getPage.mockResolvedValue({ data: [], pagination: { hasMore: false } })
    renderHook(() => useDocumentsList({ status: 'pending', type: 'insurance' }), { wrapper })
    await waitFor(() => expect(getPage).toHaveBeenCalled())
    expect(getPage.mock.calls[0][0].filters).toEqual({ status: 'pending', type: 'insurance' })
  })

  it('with a driver reads user.id (50) and filters status and type on the client', async () => {
    getPage.mockResolvedValue({
      data: [
        doc('a', 'pending', 'insurance'),
        doc('b', 'approved', 'insurance'),
        doc('c', 'pending', 'id_front')
      ],
      pagination: { hasMore: false }
    })
    const { result } = renderHook(
      () => useDocumentsList({ status: 'pending', type: 'insurance', driverId: 'drv1' }),
      { wrapper }
    )
    await waitFor(() => expect(result.current.items).toHaveLength(1))
    expect(result.current.items[0].id).toBe('a')
    expect(getPage).toHaveBeenCalledWith({
      filters: { 'user.id': 'drv1' },
      orderDirection: 'desc',
      limit: 50,
      after: undefined
    })
  })
})

describe('useDocumentsCount', () => {
  it('counts with the server filters, adding the driver when one is chosen', async () => {
    const { result } = renderHook(() => useDocumentsCount({ status: 'pending' }), { wrapper })
    await waitFor(() => expect(result.current.data).toBe(3))
    expect(count).toHaveBeenCalledWith({ filters: { status: 'pending', type: undefined } })

    count.mockClear()
    renderHook(() => useDocumentsCount({ status: 'pending', driverId: 'drv1' }), { wrapper })
    await waitFor(() =>
      expect(count).toHaveBeenCalledWith({
        filters: { 'user.id': 'drv1', status: 'pending', type: undefined }
      })
    )
  })
})
