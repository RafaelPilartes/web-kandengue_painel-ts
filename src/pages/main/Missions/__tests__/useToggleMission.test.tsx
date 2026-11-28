// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const confirm = vi.fn()
const mutateAsync = vi.fn()
vi.mock('@/hooks/useConfirm', () => ({ useConfirm: () => confirm }))
vi.mock('@/viewModels/MissionViewModel', () => ({
  useMissionsActions: () => ({ updateMission: { mutateAsync } })
}))
vi.mock('@/utils/toasts', () => ({ showToast: vi.fn() }))

import { toggleMissionConfirm, useToggleMission } from '../useToggleMission'

const active = { id: 'm1', is_active: true, type: 'daily', target: 10 } as never
const inactive = { id: 'm1', is_active: false, type: 'daily', target: 10 } as never

beforeEach(() => {
  confirm.mockReset()
  mutateAsync.mockReset()
})

describe('toggleMissionConfirm', () => {
  it('asks in danger tone to deactivate and in primary tone to activate', () => {
    const off = toggleMissionConfirm(active)
    expect(off.confirmLabel).toBe('Desactivar missão')
    expect(off.tone).toBe('danger')
    const on = toggleMissionConfirm(inactive)
    expect(on.confirmLabel).toBe('Activar missão')
    expect(on.tone).toBeUndefined()
  })
})

describe('useToggleMission', () => {
  it('writes nothing when the admin cancels', async () => {
    confirm.mockResolvedValue(false)
    const { result } = renderHook(() => useToggleMission())
    await act(() => result.current.toggleMission(active))
    expect(mutateAsync).not.toHaveBeenCalled()
  })

  it('flips is_active after confirming, with the same payload as before', async () => {
    confirm.mockResolvedValue(true)
    mutateAsync.mockResolvedValue(undefined)
    const { result } = renderHook(() => useToggleMission())
    await act(() => result.current.toggleMission(active))
    expect(mutateAsync).toHaveBeenCalledWith({
      id: 'm1',
      mission: { is_active: false }
    })
    expect(result.current.togglingId).toBeNull()
  })
})
