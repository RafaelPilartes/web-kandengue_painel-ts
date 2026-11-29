// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DetailTabs } from '../tabs'

afterEach(cleanup)

const tabs = [
  { value: 'a', label: 'Dados', content: <p>conteúdo A</p> },
  { value: 'b', label: 'Corridas', count: 12, content: <p>conteúdo B</p> },
  { value: 'c', label: 'Documentos', content: <p>conteúdo C</p> }
]

describe('DetailTabs', () => {
  it('exposes tablist, tab and tabpanel with the right selection', () => {
    render(<DetailTabs defaultValue="a" tabs={tabs} />)
    expect(screen.getByRole('tablist')).toBeTruthy()
    expect(screen.getAllByRole('tab')).toHaveLength(3)
    expect(screen.getByRole('tab', { name: /Dados/ }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('tabpanel').textContent).toBe('conteúdo A')
    expect(screen.queryByText('conteúdo B')).toBeNull()
  })

  it('shows the count next to the label', () => {
    render(<DetailTabs defaultValue="a" tabs={tabs} />)
    expect(screen.getByRole('tab', { name: 'Corridas 12' })).toBeTruthy()
  })

  it('moves with the arrow keys, wrapping around, and reports the change', () => {
    const onValueChange = vi.fn()
    render(<DetailTabs defaultValue="a" onValueChange={onValueChange} tabs={tabs} />)
    fireEvent.keyDown(screen.getByRole('tab', { name: /Dados/ }), { key: 'ArrowRight' })
    expect(screen.getByRole('tabpanel').textContent).toBe('conteúdo B')
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: /Corridas/ }))
    fireEvent.keyDown(screen.getByRole('tab', { name: /Corridas/ }), { key: 'End' })
    expect(screen.getByRole('tabpanel').textContent).toBe('conteúdo C')
    fireEvent.keyDown(screen.getByRole('tab', { name: /Documentos/ }), { key: 'ArrowRight' })
    expect(screen.getByRole('tabpanel').textContent).toBe('conteúdo A')
    expect(onValueChange).toHaveBeenLastCalledWith('a')
  })

  it('only the selected tab is in the tab order', () => {
    render(<DetailTabs defaultValue="b" tabs={tabs} />)
    expect(screen.getByRole('tab', { name: /Corridas/ }).tabIndex).toBe(0)
    expect(screen.getByRole('tab', { name: /Dados/ }).tabIndex).toBe(-1)
  })

  it('falls back to the first tab when defaultValue is unknown', () => {
    render(<DetailTabs defaultValue="zzz" tabs={tabs} />)
    expect(screen.getByRole('tab', { name: /Dados/ }).tabIndex).toBe(0)
    expect(screen.getByRole('tab', { name: /Dados/ }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('tabpanel').textContent).toBe('conteúdo A')
  })

  it('makes the tabpanel focusable', () => {
    render(<DetailTabs defaultValue="a" tabs={tabs} />)
    expect(screen.getByRole('tabpanel').tabIndex).toBe(0)
  })

  it('keeps every panel mounted, hidden, when keepMounted is set', () => {
    render(<DetailTabs defaultValue="a" keepMounted tabs={tabs} />)
    expect(screen.getByText('conteúdo B', { selector: 'p' })).toBeTruthy()
    expect(screen.getByRole('tabpanel').textContent).toBe('conteúdo A')
  })

  it('follows a controlled value and marks a tab that needs attention', () => {
    const marked = tabs.map(t => (t.value === 'c' ? { ...t, alert: true } : t))
    render(<DetailTabs defaultValue="a" value="c" tabs={marked} />)
    expect(screen.getByRole('tabpanel').textContent).toBe('conteúdo C')
    expect(screen.getByRole('tab', { name: /Documentos/ }).querySelector('[aria-label="com erros"]')).toBeTruthy()
  })
})
