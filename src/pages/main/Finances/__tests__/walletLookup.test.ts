import { describe, expect, it, vi } from 'vitest'
import { findWalletOfDriver } from '../walletLookup'

describe('findWalletOfDriver', () => {
  it('looks the wallet up by user.id, not by email', async () => {
    const fetchOne = vi.fn().mockResolvedValue({ id: 'w1' })
    const found = await findWalletOfDriver(fetchOne, 'driver-1')
    expect(fetchOne).toHaveBeenCalledWith('user.id', 'driver-1')
    expect(found).toEqual({ id: 'w1' })
  })
})
