// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EmptyState } from '../empty-state'

afterEach(cleanup)

describe('EmptyState', () => {
  it('keeps the plain empty look: no alert, no retry', () => {
    render(<EmptyState title="Sem corridas" description="Ainda não há." />)
    expect(screen.getByText('Sem corridas')).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('announces the error variant and retries', () => {
    const onRetry = vi.fn()
    render(<EmptyState variant="error" title="Não foi possível ler" onRetry={onRetry} />)
    expect(screen.getByRole('alert')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('renders the filtered variant with its own action, and compact spacing', () => {
    const { container } = render(
      <EmptyState
        variant="filtered"
        compact
        title="Nada com estes filtros"
        action={<button>Limpar filtros</button>}
      />
    )
    expect(screen.getByRole('button', { name: 'Limpar filtros' })).toBeTruthy()
    expect((container.firstChild as HTMLElement).className).toContain('py-6')
  })
})
