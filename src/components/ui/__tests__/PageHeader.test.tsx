// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import { PageHeader } from '../page-header'
import { Panel, Section } from '../panel'

afterEach(cleanup)
const wrap = (ui: React.ReactNode) => render(<MemoryRouter>{ui}</MemoryRouter>)

describe('PageHeader', () => {
  it('puts "Início" first in the breadcrumbs, once', () => {
    wrap(<PageHeader title="Motoristas" breadcrumbs={[{ label: 'Motoristas' }]} />)
    expect(screen.getAllByText('Início')).toHaveLength(1)
    wrap(
      <PageHeader
        title="X"
        breadcrumbs={[{ label: 'Início', to: '/' }, { label: 'X' }]}
      />
    )
    expect(screen.getAllByText('Início')).toHaveLength(2)
  })

  it('renders the back link, status, meta, description and actions', () => {
    wrap(
      <PageHeader
        title="Ana"
        backTo="/users/drivers"
        backLabel="Motoristas"
        status={<span>Activo</span>}
        meta="Membro desde 12/03/2025"
        description="Uma frase."
        actions={<button>Guardar alterações</button>}
      />
    )
    expect(screen.getByRole('link', { name: 'Motoristas' })).toHaveProperty(
      'pathname',
      '/users/drivers'
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Ana' })).toBeTruthy()
    expect(screen.getByText('Activo')).toBeTruthy()
    expect(screen.getByText('Membro desde 12/03/2025')).toBeTruthy()
    expect(screen.getByText('Uma frase.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Guardar alterações' })).toBeTruthy()
  })

  it('has no breadcrumbs or back link unless asked', () => {
    wrap(<PageHeader title="Só título" />)
    expect(screen.queryByRole('link')).toBeNull()
  })
})

describe('Panel / Section', () => {
  it('shows the description under the title, and the actions', () => {
    render(
      <Panel title="Dados" description="Para que serve." actions={<button>Editar</button>}>
        corpo
      </Panel>
    )
    expect(screen.getByRole('heading', { level: 2, name: 'Dados' })).toBeTruthy()
    expect(screen.getByText('Para que serve.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Editar' })).toBeTruthy()
  })

  it('exports Section as the same component as Panel', () => {
    expect(Section).toBe(Panel)
  })
})
