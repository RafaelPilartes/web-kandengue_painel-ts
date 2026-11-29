// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { StatusBadge } from '../status-badge'

afterEach(cleanup)

describe('StatusBadge', () => {
  it('renders the label of a known value', () => {
    render(<StatusBadge domain="ride" value="picked_up" />)
    expect(screen.getByText('Passageiro a bordo')).toBeTruthy()
  })

  it('accepts a boolean for the online domain', () => {
    render(<StatusBadge domain="online" value={true} />)
    expect(screen.getByText('Disponível')).toBeTruthy()
  })

  it('renders a dash and keeps the raw value out of the text when unknown', () => {
    render(<StatusBadge domain="ride" value="brand_new_state" />)
    const dash = screen.getByText('—')
    expect(dash.getAttribute('title')).toBe('brand_new_state')
    expect(screen.queryByText('brand_new_state')).toBeNull()
  })

  it('renders a dash for an empty value', () => {
    render(<StatusBadge domain="ride" value={undefined} />)
    expect(screen.getByText('—')).toBeTruthy()
  })
})
