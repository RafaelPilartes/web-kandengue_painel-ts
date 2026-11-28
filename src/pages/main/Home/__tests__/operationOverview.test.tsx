// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'

const calls = vi.hoisted(() => ({
  userCounts: [] as unknown[],
  rideCounts: [] as unknown[],
  aggregates: [] as unknown[],
  pages: [] as unknown[],
  ranges: [] as unknown[]
}))

vi.mock('@/domain/usecases/userUseCase', () => ({
  userUseCase: {
    executeCount: async (q?: { filters?: { status?: string } }) => {
      calls.userCounts.push(q)
      return q?.filters?.status === 'deleted' ? 3 : 10
    },
    executeGetById: async () => null
  }
}))
vi.mock('@/domain/usecases/driverUseCase', () => ({
  driverUseCase: {
    executeCount: async (q?: { filters?: { status?: string } }) =>
      q?.filters?.status === 'deleted' ? 1 : 5,
    executeGetById: async (id: string) => ({ id, name: `Motorista ${id}` })
  }
}))
vi.mock('@/domain/usecases/adminUseCase', () => ({
  adminUseCase: { executeGetById: async () => null }
}))
vi.mock('@/domain/usecases/rideUseCase', () => ({
  rideUseCase: {
    executeCount: async (q: unknown) => {
      calls.rideCounts.push(q)
      return 2
    },
    executeAggregate: async (q: unknown) => {
      calls.aggregates.push(q)
      return { n: 42, revenue: 123456 }
    },
    executeGetPage: async (o: unknown) => {
      calls.pages.push(o)
      return { data: [] }
    }
  }
}))
vi.mock('@/domain/usecases/metricsDailyUseCase', () => ({
  metricsDailyUseCase: {
    executeGetRange: async (from: string, to: string) => {
      calls.ranges.push([from, to])
      return []
    }
  }
}))
vi.mock('react-chartjs-2', () => ({ Bar: () => null, Line: () => null }))
vi.mock('react-leaflet', () => ({
  MapContainer: () => null,
  TileLayer: () => null,
  Marker: () => null,
  Popup: () => null
}))
vi.mock('@/hooks/useAccess', () => ({ useAccess: () => ({ can: () => true }) }))
vi.mock('@/stores/userStore', () => ({ useAdminStore: () => undefined }))
vi.mock('../MyWorkPanel', () => ({ MyWorkPanel: () => null }))
vi.mock('@/components/Breadcrumbs', () => ({ Breadcrumbs: () => null }))

const { OperationOverview } = await import('../../home')

afterEach(cleanup)

describe('Home KPIs', () => {
  it('count people and rides on the server, not from loaded lists', async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } }
    })
    render(
      <QueryClientProvider client={client}>
        <OperationOverview />
      </QueryClientProvider>
    )

    // users 10 - deleted 3; drivers 5 - deleted 1
    await waitFor(() => expect(screen.getByText('7')).toBeTruthy())
    expect(screen.getByText('4')).toBeTruthy()
    // completed rides come from one aggregate read
    expect(screen.getByText('42')).toBeTruthy()

    expect(calls.userCounts).toContainEqual({ filters: { status: 'deleted' } })
    expect(calls.aggregates).toEqual([{ filters: { status: 'completed' } }])
    // the active count and list share one status list
    const anyOf = (calls.rideCounts[0] as { anyOf: { values: string[] } }).anyOf
    expect(anyOf.values).toEqual([
      'driver_on_the_way',
      'arrived_pickup',
      'picked_up',
      'arrived_dropoff'
    ])
    expect(calls.pages[0]).toMatchObject({
      anyOf: { values: anyOf.values },
      limit: 50
    })
    // one year of summaries, never a list of rides
    expect(calls.ranges).toHaveLength(1)
  })
})
