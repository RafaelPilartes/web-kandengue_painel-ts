// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { StatCard } from '../stat-card'

afterEach(cleanup)
const wrap = (ui: React.ReactNode) => render(<MemoryRouter>{ui}</MemoryRouter>)

describe('StatCard', () => {
  it('shows the formatted value as plain text, with label and hint', () => {
    wrap(<StatCard label="Corridas activas" value="42" hint="Agora" />)
    expect(screen.getByText('42')).toBeTruthy()
    expect(screen.getByText('Corridas activas')).toBeTruthy()
    expect(screen.getByText('Agora')).toBeTruthy()
  })

  it('becomes a link when `to` is given', () => {
    wrap(<StatCard label="Saques" value="3" to="/withdrawals" />)
    expect(screen.getByRole('link', { name: /Saques/ })).toHaveProperty('pathname', '/withdrawals')
  })

  it('shows a dash while loading', () => {
    wrap(<StatCard label="Total" value="0 Kz" query={{ isLoading: true, isError: false, onRetry: vi.fn() }} />)
    expect(screen.queryByText('0 Kz')).toBeNull()
    expect(screen.getByLabelText('A carregar')).toBeTruthy()
  })

  it('never shows 0 for a failed read, offers a retry, and drops the link', () => {
    const onRetry = vi.fn()
    wrap(
      <StatCard
        label="Total"
        value="0 Kz"
        to="/x"
        query={{ isLoading: false, isError: true, onRetry }}
      />
    )
    expect(screen.queryByText('0 Kz')).toBeNull()
    expect(screen.queryByRole('link')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(onRetry).toHaveBeenCalled()
  })
})
