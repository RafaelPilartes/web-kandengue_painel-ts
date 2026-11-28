// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { RateBandInterface } from '@rafaelpilartes/kandengue-shared/interfaces'

let BandsSection: typeof import('../BandsSection').BandsSection
let ConfirmProvider: typeof import('@/hooks/useConfirm').ConfirmProvider

beforeAll(async () => {
  const root = document.createElement('div')
  root.id = 'root'
  document.body.appendChild(root)
  BandsSection = (await import('../BandsSection')).BandsSection
  ConfirmProvider = (await import('@/hooks/useConfirm')).ConfirmProvider
})
afterEach(cleanup)

const band = (start_time: string, end_time: string, base_fare = 750): RateBandInterface => ({
  start_time,
  end_time,
  base_fare,
  price_per_km: 200,
  price_per_minute: 50,
  wait_time_free_minutes: 5
})

const onChange = vi.fn()

function Harness({ initial }: { initial: RateBandInterface[] }) {
  const [bands, setBands] = useState(initial)
  return (
    <ConfirmProvider>
      <BandsSection
        bands={bands}
        onChange={next => {
          onChange(next)
          setBands(next)
        }}
      />
    </ConfirmProvider>
  )
}

describe('BandsSection', () => {
  it('shows one card per band and warns about a gap', () => {
    render(<Harness initial={[band('06:00', '20:00')]} />)
    expect(screen.getAllByText('Faixa 06:00–20:00').length).toBeGreaterThan(0)
    expect(screen.getByRole('alert').textContent).toContain('Sem faixa entre')
    // The only band cannot be removed.
    expect((screen.getByRole('button', { name: /Remover Faixa/ }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('adds a band pre-filled with the first gap, only in form state', async () => {
    onChange.mockClear()
    render(<Harness initial={[band('06:00', '20:00')]} />)
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar faixa' }))
    const start = (await screen.findByLabelText('Começa às')) as HTMLInputElement
    expect(start.value).toBe('20:00')
    expect((screen.getByLabelText('Acaba às') as HTMLInputElement).value).toBe('06:00')
    expect(onChange).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Guardar faixa' }))
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange.mock.calls[0]![0]).toHaveLength(2)
  })

  it('edits a band and keeps the others', async () => {
    onChange.mockClear()
    render(<Harness initial={[band('06:00', '20:00'), band('20:00', '06:00', 1000)]} />)
    fireEvent.click(screen.getByRole('button', { name: 'Editar Dia' }))
    fireEvent.change(await screen.findByLabelText(/Preço de partida/), { target: { value: '800' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar faixa' }))
    const next = onChange.mock.calls[0]![0] as RateBandInterface[]
    expect(next.map(b => b.base_fare)).toEqual([800, 1000])
  })

  it('cancelling the modal changes nothing', async () => {
    onChange.mockClear()
    render(<Harness initial={[band('06:00', '20:00'), band('20:00', '06:00')]} />)
    fireEvent.click(screen.getByRole('button', { name: 'Editar Noite' }))
    fireEvent.change(await screen.findByLabelText(/Preço de partida/), { target: { value: '5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(screen.queryByLabelText('Começa às')).toBeNull())
    expect(onChange).not.toHaveBeenCalled()
  })

  it('refuses a negative number in the modal', async () => {
    onChange.mockClear()
    render(<Harness initial={[band('06:00', '20:00'), band('20:00', '06:00')]} />)
    fireEvent.click(screen.getByRole('button', { name: 'Editar Dia' }))
    fireEvent.change(await screen.findByLabelText(/Por km/), { target: { value: '-1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar faixa' }))
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getAllByText('Tem de ser um número igual ou superior a 0.').length).toBeGreaterThan(0)
  })

  it('asks before removing a band', async () => {
    onChange.mockClear()
    render(<Harness initial={[band('06:00', '20:00'), band('20:00', '06:00')]} />)
    fireEvent.click(screen.getByRole('button', { name: 'Remover Noite' }))
    expect(onChange).not.toHaveBeenCalled()
    const confirmButton = await screen.findByRole('button', { name: 'Remover faixa' })
    // The dialog ignores clicks in its first 300 ms.
    await new Promise(r => setTimeout(r, 350))
    fireEvent.click(confirmButton)
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))
    expect(onChange.mock.calls[0]![0]).toHaveLength(1)
  })
})
