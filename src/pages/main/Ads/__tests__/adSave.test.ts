import { describe, expect, it, vi } from 'vitest'
import type { AdWritePayload } from '@/core/interfaces/IAdminAdRepository'
import { editSavedMessage, saveEditedAd } from '../adSave'

const payload = { title: 'T', status: 'active' } as unknown as AdWritePayload

function deps(over: Partial<{ update: () => Promise<unknown>; setStatus: () => Promise<unknown> }> = {}) {
  const calls: string[] = []
  return {
    calls,
    update: vi.fn(async (_id: string, _p: AdWritePayload) => {
      calls.push('put')
      await over.update?.()
    }),
    setStatus: vi.fn(async (_id: string, _s: string) => {
      calls.push('patch')
      await over.setStatus?.()
    })
  }
}

describe('saveEditedAd', () => {
  it('draft -> Publicar: PUT without status, then PATCH active', async () => {
    const d = deps()
    const r = await saveEditedAd('a1', payload, 'draft', 'active', d as never)
    expect(d.calls).toEqual(['put', 'patch'])
    expect(d.update.mock.calls[0][1]).not.toHaveProperty('status')
    expect(d.setStatus).toHaveBeenCalledWith('a1', 'active')
    expect(r).toEqual({ ok: true, message: 'Anúncio publicado.' })
  })

  it('paused -> Guardar e activar', async () => {
    const d = deps()
    const r = await saveEditedAd('a1', payload, 'paused', 'active', d as never)
    expect(d.calls).toEqual(['put', 'patch'])
    expect(r).toEqual({ ok: true, message: 'Anúncio actualizado e activado.' })
  })

  it('same status: only the PUT', async () => {
    const d = deps()
    const r = await saveEditedAd('a1', payload, 'active', 'active', d as never)
    expect(d.calls).toEqual(['put'])
    expect(r).toEqual({ ok: true, message: 'Anúncio actualizado.' })
  })

  it('a failed PUT throws and never changes the status', async () => {
    const d = deps({ update: () => Promise.reject(new Error('boom')) })
    await expect(saveEditedAd('a1', payload, 'draft', 'active', d as never)).rejects.toThrow('boom')
    expect(d.setStatus).not.toHaveBeenCalled()
  })

  it('a failed PATCH after the PUT is reported as saved-but-not-changed', async () => {
    const err = new Error('nope')
    const d = deps({ setStatus: () => Promise.reject(err) })
    const r = await saveEditedAd('a1', payload, 'draft', 'active', d as never)
    expect(r).toEqual({ ok: false, savedButStatusFailed: true, error: err })
  })

  it('messages', () => {
    expect(editSavedMessage('draft', 'draft')).toBe('Anúncio actualizado.')
    expect(editSavedMessage('active', 'active')).toBe('Anúncio actualizado.')
  })
})
