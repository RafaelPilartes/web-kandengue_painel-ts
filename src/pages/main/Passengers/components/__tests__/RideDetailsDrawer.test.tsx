// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import type { RideInterface } from '@/interfaces/IRide'

let RideDetailsDrawer: typeof import('../RideDetailsDrawer').RideDetailsDrawer

beforeAll(async () => {
  const root = document.createElement('div')
  root.id = 'root'
  document.body.appendChild(root)
  RideDetailsDrawer = (await import('../RideDetailsDrawer')).RideDetailsDrawer
})
afterEach(cleanup)

const band = { start_time: '06:30', end_time: '17:31', base_fare: 750 }

const ride = (fare: Record<string, unknown>, estimated?: Record<string, unknown>) =>
  ({
    id: 'r1',
    status: 'completed',
    fare,
    estimated_fare: estimated,
    pickup: { address: 'A' },
    dropoff: { address: 'B' }
  }) as unknown as RideInterface

const open = (r: RideInterface) =>
  render(<RideDetailsDrawer ride={r} isOpen onClose={() => undefined} />)

describe('RideDetailsDrawer, tarifa aplicada', () => {
  it('shows the band name', () => {
    open(ride({ total: 900, breakdown: {}, pricing: { rate_band: { ...band, name: 'Hora de ponta' } } }))
    expect(screen.getByText('Tarifa aplicada:')).toBeTruthy()
    expect(screen.getByText('Hora de ponta')).toBeTruthy()
  })

  it('shows the hours when the band has no name', () => {
    open(ride({ total: 900, breakdown: {}, pricing: { rate_band: band } }))
    expect(screen.getByText('06:30–17:31')).toBeTruthy()
  })

  it('shows no row for a fare without pricing', () => {
    open(ride({ total: 900, breakdown: {} }))
    expect(screen.queryByText('Tarifa aplicada:')).toBeNull()
  })
})
