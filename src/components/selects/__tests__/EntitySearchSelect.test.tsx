// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen
} from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { userSearch, driverSearch, adminSearch, byId } = vi.hoisted(() => ({
  userSearch: vi.fn(),
  driverSearch: vi.fn(),
  adminSearch: vi.fn(),
  byId: vi.fn()
}))

vi.mock('@/domain/usecases/userUseCase', () => ({
  userUseCase: { executeSearch: userSearch, executeGetById: byId }
}))
vi.mock('@/domain/usecases/driverUseCase', () => ({
  driverUseCase: { executeSearch: driverSearch, executeGetById: byId }
}))
vi.mock('@/domain/usecases/adminUseCase', () => ({
  adminUseCase: { executeSearch: adminSearch, executeGetById: byId }
}))

import { EntitySearchSelect, type Entity } from '../EntitySearchSelect'

let lastIds: string[] = []

function Harness({
  entity,
  isMulti
}: {
  entity: Entity | Entity[]
  isMulti?: boolean
}) {
  const [value, setValue] = useState<string[]>([])
  return (
    <EntitySearchSelect
      label="Pessoa"
      entity={entity}
      isMulti={isMulti}
      value={isMulti ? value : (value[0] ?? null)}
      onChange={ids => {
        lastIds = ids
        setValue(ids)
      }}
    />
  )
}

function renderHarness(props: Parameters<typeof Harness>[0]) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  })
  return render(
    <QueryClientProvider client={client}>
      <Harness {...props} />
    </QueryClientProvider>
  )
}

async function type(text: string) {
  const box = screen.getByRole('combobox', { name: 'Pessoa' })
  fireEvent.focus(box)
  fireEvent.change(box, { target: { value: text } })
}

async function flush(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

const ANA = { id: 'u1', name: 'Ana Silva', phone: '923', email: 'a@x.ao' }
const ANTONIO = { id: 'u2', name: 'António', email: 'ant@x.ao' }
const DRIVER = { id: 'd1', name: 'Ana Motorista', phone: '924' }

beforeEach(() => {
  vi.useFakeTimers()
  lastIds = []
  userSearch.mockReset().mockResolvedValue([ANA, ANTONIO])
  driverSearch.mockReset().mockResolvedValue([DRIVER])
  adminSearch.mockReset().mockResolvedValue([])
  byId.mockReset().mockResolvedValue(null)
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('EntitySearchSelect', () => {
  it('shows the hint and does not search below 2 characters', async () => {
    renderHarness({ entity: 'users' })
    await type('a')
    await flush(400)
    expect(screen.getByText('Escreva pelo menos 2 caracteres')).toBeTruthy()
    expect(userSearch).not.toHaveBeenCalled()
  })

  it('searches once, 300 ms after the last keystroke', async () => {
    renderHarness({ entity: 'users' })
    await type('an')
    await flush(200)
    expect(userSearch).not.toHaveBeenCalled()
    await flush(150)
    expect(userSearch).toHaveBeenCalledTimes(1)
    expect(userSearch).toHaveBeenCalledWith('an', {
      filters: undefined,
      limit: 10
    })
  })

  it('keeps the order of the results, exact id first', async () => {
    userSearch.mockResolvedValue([ANTONIO, ANA])
    renderHarness({ entity: 'users' })
    await type('u2')
    await flush(400)
    await flush(50)
    expect(screen.getAllByRole('option').map(o => o.textContent)).toEqual([
      'Antónioant@x.ao',
      'Ana Silva923 · a@x.ao'
    ])
  })

  it('returns an array of ids in multi mode', async () => {
    renderHarness({ entity: 'users', isMulti: true })
    await type('an')
    await flush(400)
    await flush(50)
    fireEvent.click(screen.getByText('Ana Silva'))
    expect(lastIds).toEqual(['u1'])
    await type('an')
    await flush(400)
    await flush(50)
    fireEvent.click(screen.getByText('António'))
    expect(lastIds).toEqual(['u1', 'u2'])
  })

  it('groups the results by entity when there are two', async () => {
    renderHarness({ entity: ['users', 'drivers'] })
    await type('an')
    await flush(400)
    await flush(50)
    expect(screen.getByText('Passageiros')).toBeTruthy()
    expect(screen.getByText('Motoristas')).toBeTruthy()
    expect(screen.queryByText('Administradores')).toBeNull()
    expect(userSearch).toHaveBeenCalledTimes(1)
    expect(driverSearch).toHaveBeenCalledTimes(1)
  })
})
