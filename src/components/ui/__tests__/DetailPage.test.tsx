// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DetailPage } from '../detail-page'

afterEach(cleanup)

const page = (props: Partial<React.ComponentProps<typeof DetailPage>>) =>
  render(
    <MemoryRouter>
      <DetailPage title="Motorista" notFoundTitle="Motorista não encontrado" backTo="/x" {...props}>
        <p>corpo</p>
      </DetailPage>
    </MemoryRouter>
  )

describe('DetailPage', () => {
  it('shows an error with retry when the read failed', () => {
    const onRetry = vi.fn()
    page({ error: { onRetry } })
    expect(screen.getByText('Não foi possível carregar este registo.')).toBeTruthy()
    expect(screen.queryByText('corpo')).toBeNull()
    fireEvent.click(screen.getByText('Tentar de novo'))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('error wins over notFound and loading', () => {
    page({ error: { onRetry: () => {} }, notFound: true, loading: true })
    expect(screen.queryByText('Motorista não encontrado')).toBeNull()
    expect(screen.getByText('Não foi possível carregar este registo.')).toBeTruthy()
  })

  it('shows notFound when there is no error', () => {
    page({ notFound: true })
    expect(screen.getByText('Motorista não encontrado')).toBeTruthy()
  })

  it('shows loading, then the content', () => {
    const { unmount } = page({ loading: true })
    expect(screen.getByRole('status').textContent).toBe('A carregar…')
    unmount()
    page({})
    expect(screen.getByText('corpo')).toBeTruthy()
  })
})
