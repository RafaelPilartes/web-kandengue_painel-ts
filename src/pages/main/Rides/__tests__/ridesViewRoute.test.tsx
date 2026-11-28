// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  detail: { data: undefined as unknown[] | undefined, isSuccess: false },
  toast: vi.fn()
}))

vi.mock('@/viewModels/RideViewModel', () => ({
  useRidesActions: () => ({ deleteRide: { mutateAsync: vi.fn() } }),
  useRidesList: () => ({
    items: [],
    isLoading: false,
    error: null,
    refetch: vi.fn(),
    hasNextPage: false,
    isFetchingNextPage: false,
    fetchNextPage: vi.fn()
  }),
  useRidesCount: () => ({ data: 0, isError: false, refetch: vi.fn() }),
  // Only the call with a ride id from the URL returns the detail.
  useRideIdSearch: (term: string) =>
    term === 'rid-1'
      ? state.detail
      : { data: [], isLoading: false, isError: false, isSuccess: false },
  fetchRidesPage: vi.fn()
}))
vi.mock('@/hooks/useConfirm', () => ({ useConfirm: () => vi.fn() }))
vi.mock('@/utils/toasts', () => ({ showToast: state.toast }))
vi.mock('@/components/ExportListButton', () => ({ ExportListButton: () => null }))
vi.mock('@/components/ListFooter', () => ({ ListFooter: () => null }))
vi.mock('@/components/selects/EntitySearchSelect', () => ({
  EntitySearchSelect: () => null
}))
vi.mock('@/components/selects/SelectSearchableCustom', () => ({
  SelectSearchableCustom: () => null
}))
vi.mock('@/pages/main/Passengers/components/RideDetailsDrawer', () => ({
  RideDetailsDrawer: ({
    ride,
    isOpen,
    onClose
  }: {
    ride: { id: string } | null
    isOpen: boolean
    onClose: () => void
  }) =>
    isOpen && ride ? (
      <button onClick={onClose}>drawer {ride.id}</button>
    ) : null
}))

const { RidesPage } = await import('../index')

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>
}

function at(path: string, entries = [path]) {
  render(
    <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
      <Where />
      <Routes>
        <Route path="/rides" element={<RidesPage />} />
        <Route path="/rides/view/:deliveryId" element={<RidesPage />} />
        <Route path="/drivers/d1" element={<p>motorista</p>} />
      </Routes>
    </MemoryRouter>
  )
}

beforeEach(() => {
  state.detail = { data: undefined, isSuccess: false }
  state.toast.mockClear()
})
afterEach(cleanup)

describe('ride detail route', () => {
  it('is registered for the same page as the list', () => {
    const source = readFileSync(join(__dirname, '../../../../routes/Routes.tsx'), 'utf8')
    expect(source).toMatch(/path=\{routsNameMain\.rides\.view\}/)
  })

  it('opens the drawer for the ride in the URL', () => {
    state.detail = { data: [{ id: 'rid-1' }], isSuccess: true }
    at('/rides/view/rid-1')
    expect(screen.getByText('drawer rid-1')).toBeTruthy()
  })

  it('shows a toast and goes back to the list when the ride does not exist', () => {
    state.detail = { data: [], isSuccess: true }
    at('/rides/view/rid-1')
    expect(state.toast).toHaveBeenCalledWith('error', 'Corrida não encontrada.')
    expect(screen.getByTestId('where').textContent).toBe('/rides')
  })

  it('closing goes to the list when there is no history', () => {
    state.detail = { data: [{ id: 'rid-1' }], isSuccess: true }
    at('/rides/view/rid-1')
    fireEvent.click(screen.getByText('drawer rid-1'))
    expect(screen.getByTestId('where').textContent).toBe('/rides')
  })

  it('closing goes back to where the admin came from', () => {
    state.detail = { data: [{ id: 'rid-1' }], isSuccess: true }
    at('/rides/view/rid-1', ['/drivers/d1', '/rides/view/rid-1'])
    fireEvent.click(screen.getByText('drawer rid-1'))
    expect(screen.getByTestId('where').textContent).toBe('/drivers/d1')
  })
})
