// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { ConfirmProvider } from '@/hooks/useConfirm'
import { resetScrollLockForTests } from '@/components/modal/AppModal'

const listArgs = vi.fn()
const countArgs = vi.fn()
const can = vi.fn()

const docs = [
  {
    id: 'd1',
    type: 'driver_license',
    status: 'pending',
    url: 'https://x.test/a.jpg',
    user: { id: 'drv1' },
    created_at: new Date('2026-11-20T10:00:00Z')
  },
  {
    id: 'd2',
    type: 'insurance',
    status: 'pending',
    url: 'https://x.test/b.pdf',
    vehicle_id: 'veh1',
    user: { id: 'drv1' },
    created_at: new Date('2026-11-19T10:00:00Z')
  }
]

vi.mock('@/viewModels/DocumentViewModel', () => ({
  useDocumentsActions: () => ({
    approveDocument: { mutateAsync: vi.fn() },
    rejectDocument: { mutateAsync: vi.fn() }
  }),
  useDocumentsList: (f: unknown) => {
    listArgs(f)
    return {
      items: docs,
      isLoading: false,
      error: null,
      hasNextPage: false,
      isFetchingNextPage: false,
      fetchNextPage: vi.fn(),
      refetch: vi.fn()
    }
  },
  useDocumentsCount: (f: unknown) => {
    countArgs(f)
    return { data: 2 }
  }
}))
vi.mock('@/hooks/useDriversByIds', () => ({
  useDriversByIds: () => ({
    driversById: new Map([['drv1', { id: 'drv1', name: 'Ana Silva', phone: '923000000' }]])
  })
}))
vi.mock('@/hooks/useAccess', () => ({ useAccess: () => ({ can }) }))
vi.mock('@/components/selects/SelectSearchableCustom', () => ({
  SelectSearchableCustom: ({
    name,
    options,
    defaultValue,
    onOptionChange
  }: {
    name: string
    options: { value: string; label: string }[]
    defaultValue?: string
    onOptionChange: (v: string) => void
  }) => (
    <select aria-label={name} defaultValue={defaultValue} onChange={e => onOptionChange(e.target.value)}>
      {options.map(o => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
}))
vi.mock('@/components/selects/EntitySearchSelect', () => ({
  EntitySearchSelect: ({ onChange }: { onChange: (ids: string[], picked: { id: string }[]) => void }) => (
    <button onClick={() => onChange(['drv1'], [{ id: 'drv1' }])}>pick driver</button>
  )
}))

import { DocumentsPage } from '../index'

beforeAll(() => {
  const root = document.createElement('div')
  root.id = 'root'
  document.body.appendChild(root)
})
afterEach(() => {
  cleanup()
  resetScrollLockForTests()
  vi.clearAllMocks()
})

const renderPage = () =>
  render(
    <MemoryRouter>
      <ConfirmProvider>
        <DocumentsPage />
      </ConfirmProvider>
    </MemoryRouter>
  )

describe('DocumentsPage', () => {
  it('renders a card per document with type, driver and status', () => {
    can.mockReturnValue(true)
    renderPage()
    expect(screen.getByRole('button', { name: /^Abrir Carta de condução de Ana Silva/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /^Abrir Seguro de Ana Silva/ })).toBeTruthy()
    expect(screen.getAllByText(/Ana Silva · 923000000/)).toHaveLength(2)
    expect(screen.getByText('Documento da viatura')).toBeTruthy()
    expect(screen.getByText('2 resultados')).toBeTruthy()
  })

  it('starts on pending and changes the query when the filters change', () => {
    can.mockReturnValue(true)
    renderPage()
    expect(listArgs).toHaveBeenLastCalledWith({ status: 'pending', type: undefined, driverId: undefined })

    fireEvent.change(screen.getByLabelText('type'), { target: { value: 'insurance' } })
    expect(listArgs).toHaveBeenLastCalledWith({ status: 'pending', type: 'insurance', driverId: undefined })

    fireEvent.change(screen.getByLabelText('status'), { target: { value: 'rejected' } })
    expect(listArgs).toHaveBeenLastCalledWith({ status: 'rejected', type: 'insurance', driverId: undefined })

    fireEvent.click(screen.getByText('pick driver'))
    expect(listArgs).toHaveBeenLastCalledWith({ status: 'rejected', type: 'insurance', driverId: 'drv1' })
    expect(countArgs).toHaveBeenLastCalledWith({ status: 'rejected', type: 'insurance', driverId: 'drv1' })
  })

  it('opens the shared review drawer with the decision buttons for a permitted admin', () => {
    can.mockReturnValue(true)
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: /^Abrir Carta de condução de Ana Silva/ }))
    expect(screen.getByText('Aprovar documento')).toBeTruthy()
    expect(screen.getByText('Recusar documento')).toBeTruthy()
  })

  it('hides the decision buttons without the permission', () => {
    can.mockReturnValue(false)
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: /^Abrir Carta de condução de Ana Silva/ }))
    expect(screen.queryByText('Aprovar documento')).toBeNull()
    expect(screen.queryByText('Recusar documento')).toBeNull()
  })
})
