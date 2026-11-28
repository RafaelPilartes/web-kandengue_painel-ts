// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DataTable, type DataTableColumn } from '../DataTable'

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
