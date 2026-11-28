import { describe, expect, it } from 'vitest'
import { ridePersonFilter } from '../personFilter'

describe('ridePersonFilter', () => {
  it('filters rides of a passenger by user.id', () => {
    expect(ridePersonFilter({ id: 'u1', entity: 'users' })).toEqual({
      'user.id': 'u1'
    })
  })

  it('filters rides of a driver by driver.id', () => {
    expect(ridePersonFilter({ id: 'd1', entity: 'drivers' })).toEqual({
      'driver.id': 'd1'
    })
  })

  it('adds nothing without a person', () => {
    expect(ridePersonFilter(null)).toEqual({})
  })
})
