// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { SettingsGroup } from '../settings-group'

afterEach(cleanup)

describe('SettingsGroup', () => {
  it('renders title, description and children', () => {
    render(
      <SettingsGroup title="Preço" description="O que se cobra.">
        <p>campo</p>
      </SettingsGroup>
    )
    expect(screen.getByRole('heading', { name: 'Preço' })).toBeTruthy()
    expect(screen.getByText('O que se cobra.')).toBeTruthy()
    expect(screen.getByText('campo')).toBeTruthy()
  })

  it('has no advanced block unless asked', () => {
    const { container } = render(<SettingsGroup title="T">x</SettingsGroup>)
    expect(container.querySelector('details')).toBeNull()
  })

  it('keeps "Avançado" closed by default, opens and closes it, and keeps fields mounted', () => {
    const { container } = render(
      <SettingsGroup title="T" advanced={{ children: <input aria-label="Tecto" /> }}>
        x
      </SettingsGroup>
    )
    const details = container.querySelector('details')!
    expect(details.open).toBe(false)
    expect(screen.getByText('Avançado').closest('summary')).toBeTruthy()
    expect(screen.getByLabelText('Tecto', { selector: 'input' })).toBeTruthy()
    details.open = true
    expect(details.open).toBe(true)
    details.open = false
    expect(details.open).toBe(false)
  })

  it('accepts a custom label and an initially open state', () => {
    const { container } = render(
      <SettingsGroup title="T" advanced={{ label: 'Mais opções', defaultOpen: true, children: 'y' }}>
        x
      </SettingsGroup>
    )
    expect(screen.getByText('Mais opções')).toBeTruthy()
    expect(container.querySelector('details')!.open).toBe(true)
  })

  it('stays open once the error that opened it goes away', () => {
    const group = (open: boolean) => (
      <SettingsGroup title="T" advanced={{ defaultOpen: open, children: 'y' }}>x</SettingsGroup>
    )
    const { container, rerender } = render(group(true))
    expect(container.querySelector('details')!.open).toBe(true)
    rerender(group(false))
    expect(container.querySelector('details')!.open).toBe(true)
  })

  it('opens when defaultOpen turns true later', () => {
    const group = (open: boolean) => (
      <SettingsGroup title="T" advanced={{ defaultOpen: open, children: 'y' }}>x</SettingsGroup>
    )
    const { container, rerender } = render(group(false))
    expect(container.querySelector('details')!.open).toBe(false)
    rerender(group(true))
    expect(container.querySelector('details')!.open).toBe(true)
  })
})
