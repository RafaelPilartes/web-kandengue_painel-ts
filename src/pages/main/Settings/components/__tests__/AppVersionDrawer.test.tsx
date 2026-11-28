// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AppVersionsPayload } from '@/core/interfaces/IAdminConfigRepository'
import {
  AppVersionDrawer,
  compareVersions,
  risingMinimums,
  versionErrors
} from '../AppVersionDrawer'

afterEach(cleanup)

const base: AppVersionsPayload = {
  min_version_driver_android: '1.0.0',
  min_version_driver_ios: '1.0.0',
  latest_version_driver_android: '1.2.0',
  latest_version_driver_ios: '1.2.0',
  min_version_passenger_android: '1.0.0',
  min_version_passenger_ios: '1.0.0',
  latest_version_passenger_android: '1.2.0',
  latest_version_passenger_ios: '1.2.0'
}

describe('version helpers', () => {
  it('compares numerically', () => {
    expect(compareVersions('1.10.0', '1.9.0')).toBe(1)
    expect(compareVersions('1.0.0', '1.0.0')).toBe(0)
  })

  it('accepts a valid object and flags a bad format or min above latest', () => {
    expect(versionErrors(base)).toEqual([])
    expect(versionErrors({ ...base, min_version_driver_ios: 'abc' })).toHaveLength(1)
    expect(versionErrors({ ...base, min_version_driver_ios: '2.0.0' })).toHaveLength(1)
  })

  it('lists only the minimums that go up', () => {
    const next = { ...base, min_version_driver_ios: '1.1.0', latest_version_driver_ios: '1.2.0' }
    expect(risingMinimums(base, next)).toEqual(['driver_ios'])
    expect(risingMinimums(base, base)).toEqual([])
  })
})

describe('AppVersionDrawer', () => {
  it('saves the full 8-field object with only this platform changed', async () => {
    const onSave = vi.fn().mockResolvedValue(true)
    const onClose = vi.fn()
    render(
      <AppVersionDrawer target="driver_ios" current={base} onSave={onSave} onClose={onClose} />
    )
    const save = screen.getByRole('button', { name: /Guardar/ }) as HTMLButtonElement
    expect(save.disabled).toBe(true)
    fireEvent.change(screen.getByLabelText(/Versão mais recente/), {
      target: { value: '1.3.0' }
    })
    fireEvent.click(save)
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1))
    expect(onSave).toHaveBeenCalledWith({ ...base, latest_version_driver_ios: '1.3.0' })
    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  it('stays open when the save is cancelled', async () => {
    const onSave = vi.fn().mockResolvedValue(false)
    const onClose = vi.fn()
    render(
      <AppVersionDrawer target="driver_ios" current={base} onSave={onSave} onClose={onClose} />
    )
    fireEvent.change(screen.getByLabelText(/Versão mínima/), { target: { value: '1.1.0' } })
    fireEvent.click(screen.getByRole('button', { name: /Guardar/ }))
    await waitFor(() => expect(onSave).toHaveBeenCalled())
    expect(onClose).not.toHaveBeenCalled()
  })
})
