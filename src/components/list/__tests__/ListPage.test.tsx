// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import { ListPage } from '../ListPage'

afterEach(cleanup)

const renderPage = (props: Partial<Parameters<typeof ListPage>[0]> = {}) =>
  render(
    <MemoryRouter>
      <ListPage
        header={{
          title: 'Motoristas',
          description: 'Consulte os motoristas.',
          breadcrumbs: [{ label: 'Utilizadores' }, { label: 'Motoristas' }]
        }}
        filters={<span>filtro</span>}
        search={<span>pesquisa</span>}
        exportButton={<button>Exportar</button>}
        primaryAction={<button>Criar motorista</button>}
        footer={<p>rodapé</p>}
        {...props}
      >
        <p>tabela</p>
      </ListPage>
    </MemoryRouter>
  )

describe('ListPage', () => {
  it('renders the header, the actions, the children and the footer', () => {
    renderPage()
    expect(screen.getByRole('heading', { level: 1, name: 'Motoristas' })).toBeTruthy()
    expect(screen.getByText('Consulte os motoristas.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Exportar' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Criar motorista' })).toBeTruthy()
    expect(screen.getByText('tabela')).toBeTruthy()
    expect(screen.getByText('rodapé')).toBeTruthy()
  })

  it('renders the filters and the search slots', () => {
    renderPage()
    expect(screen.getByText('filtro')).toBeTruthy()
    expect(screen.getByText('pesquisa')).toBeTruthy()
  })

  it('works without the optional slots', () => {
    renderPage({ filters: undefined, search: undefined, exportButton: undefined, primaryAction: undefined })
    expect(screen.queryByText('filtro')).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.getByText('tabela')).toBeTruthy()
  })
})
