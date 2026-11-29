// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'

import { ConfirmProvider } from '@/hooks/useConfirm'
import { resetScrollLockForTests } from '@/components/modal/AppModal'
import type { VehicleEntity } from '@/core/entities/Vehicle'
import { VehicleReviewDrawer } from '../VehicleReviewDrawer'

beforeAll(() => {
  const root = document.createElement('div')
  root.id = 'root'
  document.body.appendChild(root)
})
afterEach(() => {
  cleanup()
  resetScrollLockForTests()
})

const vehicle = {
  id: 'v1',
  plate: 'LD-12-34-AB',
  status: 'under_analysis',
  type: 'car',
  created_at: new Date('2026-11-20T10:00:00Z')
} as unknown as VehicleEntity

const renderDrawer = (canDecide: boolean) =>
  render(
    <MemoryRouter>
      <ConfirmProvider>
        <VehicleReviewDrawer
          vehicle={vehicle}
          documents={[]}
          canDecide={canDecide}
          isPending={false}
          onClose={() => {}}
          onApprove={async () => {}}
          onReject={async () => {}}
        />
      </ConfirmProvider>
    </MemoryRouter>
  )

describe('VehicleReviewDrawer', () => {
  it('shows the decision buttons to an admin who manages vehicles', () => {
    renderDrawer(true)
    expect(screen.getByText('Validar viatura')).toBeTruthy()
    expect(screen.getByText('Recusar viatura')).toBeTruthy()
  })

  it('is read-only without the permission', () => {
    renderDrawer(false)
    expect(screen.getByText(/Viatura LD-12-34-AB/)).toBeTruthy()
    expect(screen.queryByText('Validar viatura')).toBeNull()
    expect(screen.queryByText('Recusar viatura')).toBeNull()
  })
})
