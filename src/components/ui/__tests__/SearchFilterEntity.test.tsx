// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

const byId = vi.hoisted(() => ({ current: new Map<string, { name: string }>() }))
vi.mock('@/hooks/useEntitiesByIds', () => ({
  useEntitiesByIds: () => ({ byId: byId.current, isLoading: false })
}))

import { SearchField } from '../search-field'
import { FilterBar } from '../filter-bar'
import { EntityName, PersonName } from '../entity-name'
import { DetailPage } from '../detail-page'

afterEach(() => {
  cleanup()
  byId.current = new Map()
})

describe('SearchField', () => {
  it('is a labelled search box that passes value and onChange through', () => {
    const onChange = vi.fn()
    render(<SearchField label="Pesquisar motoristas" value="ab" onChange={onChange} />)
    const input = screen.getByRole('searchbox', { name: 'Pesquisar motoristas' }) as HTMLInputElement
    expect(input.value).toBe('ab')
    fireEvent.change(input, { target: { value: 'abc' } })
    expect(onChange).toHaveBeenCalled()
    expect(screen.queryByRole('button')).toBeNull()
  })
})

describe('FilterBar', () => {
  it('renders the filters and the search', () => {
    render(
      <FilterBar search={<SearchField label="Pesquisar" />}>
        <select aria-label="Estado" />
      </FilterBar>
    )
    expect(screen.getByLabelText('Estado')).toBeTruthy()
    expect(screen.getByRole('searchbox')).toBeTruthy()
  })
})

describe('EntityName', () => {
  it('shows the name and keeps the id out of the main text', () => {
    byId.current = new Map([['u-123', { name: 'Ana Silva' }]])
    render(<PersonName collection="users" id="u-123" />)
    const name = screen.getByText('Ana Silva')
    expect(name.getAttribute('title')).toBe('u-123')
    expect(screen.queryByText('u-123')).toBeNull()
  })

  it('shows a dash while loading or when missing, never the id', () => {
    render(<EntityName collection="drivers" id="d-999" />)
    expect(screen.getByText('—')).toBeTruthy()
    expect(screen.queryByText('d-999')).toBeNull()
  })

  it('offers the id as a copy field on request', () => {
    byId.current = new Map([['u-1', { name: 'Ana' }]])
    render(<EntityName collection="users" id="u-1" showId />)
    expect(screen.getByText('u-1')).toBeTruthy()
    expect(screen.getByTitle('Copiar')).toBeTruthy()
  })
})

describe('DetailPage', () => {
  const wrap = (ui: React.ReactNode) =>
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>{ui}</MemoryRouter>
      </QueryClientProvider>
    )

  it('renders the header and the content', () => {
    wrap(
      <DetailPage title="Ana" backTo="/users/drivers" backLabel="Motoristas" notFoundTitle="Motorista não encontrado">
        <p>detalhe</p>
      </DetailPage>
    )
    expect(screen.getByRole('heading', { name: 'Ana' })).toBeTruthy()
    expect(screen.getByText('detalhe')).toBeTruthy()
  })

  it('shows "não encontrado" as an error state with a way back', () => {
    wrap(
      <DetailPage notFound title="Motorista" backTo="/users/drivers" backLabel="Motoristas" notFoundTitle="Motorista não encontrado">
        <p>detalhe</p>
      </DetailPage>
    )
    expect(screen.getByRole('alert').textContent).toContain('Motorista não encontrado')
    expect(screen.getByRole('link', { name: 'Motoristas' })).toBeTruthy()
    expect(screen.queryByText('detalhe')).toBeNull()
  })

  it('shows a loading note instead of the content while loading', () => {
    wrap(
      <DetailPage loading title="Ana" notFoundTitle="x">
        <p>detalhe</p>
      </DetailPage>
    )
    expect(screen.getByRole('status')).toBeTruthy()
    expect(screen.queryByText('detalhe')).toBeNull()
  })
})
