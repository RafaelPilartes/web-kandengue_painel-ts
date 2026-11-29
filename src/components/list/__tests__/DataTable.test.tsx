// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DataRow, DataTable, type DataTableColumn } from '../DataTable'

afterEach(cleanup)

const columns: DataTableColumn[] = [
  { key: 'a', header: 'Motorista' },
  { key: 'b', header: 'Contacto' },
  { key: 'c', header: 'Acções', srOnly: true }
]
const empty = { title: 'Ainda não há motoristas' }
const ready = { isLoading: false, isError: false, isEmpty: false }

const renderTable = (
  state = ready,
  emptyProps: Parameters<typeof DataTable>[0]['empty'] = empty
) =>
  render(
    <DataTable columns={columns} state={state} empty={emptyProps} caption="Lista de motoristas">
      <tr>
        <td>Ana</td>
        <td>923</td>
        <td />
      </tr>
    </DataTable>
  )

describe('DataTable', () => {
  it('draws the headers, the caption and the rows', () => {
    renderTable()
    expect(screen.getByRole('columnheader', { name: 'Motorista' })).toBeTruthy()
    expect(screen.getByText('Lista de motoristas').className).toContain('sr-only')
    expect(screen.getByText('Ana')).toBeTruthy()
  })

  it('keeps the actions header for screen readers only', () => {
    renderTable()
    expect(screen.getByText('Acções').className).toContain('sr-only')
  })

  it('shows skeleton rows instead of the children while loading', () => {
    renderTable({ ...ready, isLoading: true })
    expect(screen.getAllByTestId('skeleton-row').length).toBeGreaterThan(0)
    expect(screen.queryByText('Ana')).toBeNull()
  })

  it('shows the error state and retries', () => {
    const onRetry = vi.fn()
    renderTable({ ...ready, isError: true, onRetry } as typeof ready)
    expect(screen.getByRole('alert')).toBeTruthy()
    expect(screen.queryByText('Ana')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('tells an empty list from an empty filtered list', () => {
    renderTable({ ...ready, isEmpty: true })
    expect(screen.getByText('Ainda não há motoristas')).toBeTruthy()
    cleanup()
    renderTable({ ...ready, isEmpty: true }, { title: 'Nada corresponde', filtered: true })
    expect(screen.getByText('Nada corresponde')).toBeTruthy()
    expect(screen.queryByText('Ainda não há motoristas')).toBeNull()
  })

  it('spans the whole table in every state row', () => {
    const { container } = renderTable({ ...ready, isEmpty: true })
    expect(container.querySelector('tbody td')?.getAttribute('colspan')).toBe(String(columns.length))
    cleanup()
    const err = renderTable({ ...ready, isError: true })
    expect(err.container.querySelector('tbody td')?.getAttribute('colspan')).toBe(String(columns.length))
  })
})

describe('DataTable stacked cards', () => {
  const cols: DataTableColumn[] = [
    { key: 'a', header: 'Motorista', mobile: 'title' },
    { key: 'b', header: 'Contacto' },
    { key: 'c', header: 'Nota "x" \\ y', mobile: 'meta' },
    { key: 'd', header: 'Escondida', mobile: 'hide' },
    { key: 'e', header: 'Acções', srOnly: true }
  ]
  const css = () => {
    const { container } = render(
      <DataTable columns={cols} state={ready} empty={empty}>
        <tr>
          <td>Ana</td>
        </tr>
      </DataTable>
    )
    return container.querySelector('style')?.textContent ?? ''
  }

  it('scopes the stylesheet to one table under 768 px', () => {
    const { container } = render(
      <DataTable columns={cols} state={ready} empty={empty}>
        <tr />
      </DataTable>
    )
    const scope = container.querySelector('[data-dt]')?.getAttribute('data-dt')
    expect(scope).toBeTruthy()
    expect(container.querySelector('style')?.textContent).toContain('@media (max-width:767px)')
    expect(container.querySelector('style')?.textContent).toContain(`[data-dt="${scope}"]`)
  })

  it('keeps meta labels for screen readers only, escaped, unless mobileLabel', () => {
    const text = css()
    expect(text).toMatch(/td:nth-child\(2\)::before\{content:"Contacto";position:absolute/)
    expect(text).toContain('content:"Nota \\"x\\" \\\\ y"')
    expect(text).not.toContain('content:"Motorista"')
    expect(text).not.toContain('content:"Escondida"')
    expect(text).not.toContain('content:"Acções"')
  })

  it('shows the label visibly only with mobileLabel', () => {
    const { container } = render(
      <DataTable
        columns={[{ key: 'a', header: 'Saldo', mobileLabel: true }]}
        state={ready}
        empty={empty}
      >
        <tr />
      </DataTable>
    )
    expect(container.querySelector('style')?.textContent).toContain('content:"Saldo";flex:none')
  })

  it('hides "hide" cells and pins actions to the corner', () => {
    const text = css()
    expect(text).toContain('td:nth-child(4){display:none}')
    expect(text).toContain('td:nth-child(5){position:absolute')
  })

  it('keeps the header row readable by screen readers', () => {
    renderTable()
    expect(screen.getByRole('columnheader', { name: 'Motorista' })).toBeTruthy()
  })
})

describe('DataRow', () => {
  const renderRow = (onOpen?: () => void) =>
    render(
      <table>
        <tbody>
          <DataRow onOpen={onOpen} label="Abrir Ana">
            <td>Ana</td>
            <td>
              <button type="button">Menu</button>
              <a href="#x">Link</a>
            </td>
          </DataRow>
        </tbody>
      </table>
    )

  it('is focusable and labelled', () => {
    renderRow(() => {})
    const row = screen.getByRole('row', { name: 'Abrir Ana' })
    expect(row.getAttribute('tabindex')).toBe('0')
    expect(row.hasAttribute('data-row-open')).toBe(true)
  })

  it('opens on click and on Enter', () => {
    const onOpen = vi.fn()
    renderRow(onOpen)
    fireEvent.click(screen.getByText('Ana'))
    fireEvent.keyDown(screen.getByRole('row', { name: 'Abrir Ana' }), { key: 'Enter' })
    expect(onOpen).toHaveBeenCalledTimes(2)
  })

  it('ignores clicks on buttons and links inside the row', () => {
    const onOpen = vi.fn()
    renderRow(onOpen)
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }))
    fireEvent.click(screen.getByText('Link'))
    expect(onOpen).not.toHaveBeenCalled()
  })

  it('does not open when text is selected in the row', () => {
    const onOpen = vi.fn()
    renderRow(onOpen)
    const spy = vi.spyOn(window, 'getSelection').mockReturnValue({
      toString: () => '+244 900 000 000'
    } as unknown as Selection)
    fireEvent.click(screen.getByText('Ana'))
    spy.mockRestore()
    expect(onOpen).not.toHaveBeenCalled()
  })

  it('is a plain row without onOpen', () => {
    renderRow()
    const row = screen.getByText('Ana').closest('tr')!
    expect(row.hasAttribute('data-row-open')).toBe(false)
  })
})
