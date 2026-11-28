// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import TableRowAdmin from '../TableRowAdmin'
import TableRowUser from '../TableRowUser'
import TableRowApplication from '../TableRowApplication'
import { formatRegisteredAt } from '@/utils/registeredAt'

afterEach(cleanup)

function inTable(row: React.ReactElement) {
  return render(
    <table>
      <tbody>{row}</tbody>
    </table>
  )
}

function openMenu() {
  fireEvent.click(screen.getAllByRole('button')[0])
}

describe('people list rows', () => {
  it('opens the admin detail on click and has no row menu or delete', () => {
    const onOpen = vi.fn()
    const item = { id: 'a1', name: 'Ana Silva', email: 'ana@x.ao' } as never
    inTable(<TableRowAdmin rowItem={item} onOpen={onOpen} />)
    expect(screen.queryAllByRole('button')).toHaveLength(0)
    expect(screen.queryByText('Eliminar')).toBeNull()
    fireEvent.click(screen.getByText('Ana Silva'))
    expect(onOpen).toHaveBeenCalledWith(item)
  })

  it('offers detail and delete, but no edit, for a passenger; the row opens the detail', () => {
    const open = vi.fn()
    inTable(
      <TableRowUser
        rowItem={{ id: 'u1', name: 'Rui', email: 'r@x.ao', status: 'active' } as never}
        handleDeleteRow={vi.fn()}
        openPageViewRow={open}
      />
    )
    fireEvent.click(screen.getByText('Rui'))
    expect(open).toHaveBeenCalledWith('u1')
    openMenu()
    expect(screen.getByText('Ver detalhes')).toBeTruthy()
    expect(screen.queryByText('Editar')).toBeNull()
    expect(screen.getByText('Eliminar')).toBeTruthy()
    expect(screen.getByText('Activo')).toBeTruthy()
  })

  it('shows an application with its readable state and no raw id', () => {
    inTable(
      <TableRowApplication
        rowItem={
          {
            id: 'c1',
            first_name: 'Maria',
            last_name: 'Costa',
            email: 'm@x.ao',
            status: 'pending'
          } as never
        }
        handleDeleteRow={vi.fn()}
      />
    )
    expect(screen.getByText('Maria Costa')).toBeTruthy()
    expect(screen.getByText('Pendente')).toBeTruthy()
    expect(screen.queryByText('#c1')).toBeNull()
  })

  it('opens the application detail when its row is clicked', () => {
    const open = vi.fn()
    inTable(
      <TableRowApplication
        rowItem={{ id: 'c1', first_name: 'Maria', last_name: 'Costa', status: 'pending' } as never}
        handleDeleteRow={vi.fn()}
        openPageViewRow={open}
      />
    )
    fireEvent.click(screen.getByText('Maria Costa'))
    expect(open).toHaveBeenCalledWith('c1')
  })
})

describe('formatRegisteredAt', () => {
  it('returns a dash when there is no date', () => {
    expect(formatRegisteredAt(undefined)).toBe('—')
    expect(formatRegisteredAt('not a date')).toBe('—')
  })

  it('formats Firestore timestamps and dates as dd/mm/yyyy', () => {
    const date = new Date(2026, 10, 5)
    expect(formatRegisteredAt(date)).toBe('05/11/2026')
    expect(formatRegisteredAt({ toDate: () => date })).toBe('05/11/2026')
  })
})
