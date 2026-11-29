import { describe, expect, it } from 'vitest'
import { stackGroupLabel, STACK_GROUP_FALLBACK_LABEL } from '@/constants/pricingLabels'
import { emptyState, formToInput } from '../ruleFormModel'

// The rule form moved into tabs; what it saves must not change. These are the
// payloads the form produced before the tabs, field by field.
describe('rule form payload', () => {
  it('maps a filled form to the same payload as before the tabs', () => {
    const payload = formToInput({
      ...emptyState,
      id: 'rule-1',
      name: '  Chuva na hora de ponta ',
      description: ' Acréscimo ',
      regions: 'AO-LUA, AO-BGU;AO-HUA',
      ride_types: ['car_ride' as never],
      vehicle_types: ['motorcycle' as never],
      days_of_week: [1, 2],
      time_windows: [{ start_time: '17:00', end_time: '19:30' }],
      weather: ['rain_light'],
      kind: 'fixed',
      value: 150,
      surcharge_driver_share: '40',
      stack_group: ' peak ',
      priority: 3,
      valid_from: '2026-12-01',
      valid_until: '2026-12-31',
      active: false,
      note: ' ajuste '
    })
    expect(payload).toEqual({
      id: 'rule-1',
      name: 'Chuva na hora de ponta',
      description: 'Acréscimo',
      scope: {
        regions: ['AO-LUA', 'AO-BGU', 'AO-HUA'],
        ride_types: ['car_ride'],
        vehicle_types: ['motorcycle']
      },
      conditions: {
        days_of_week: [1, 2],
        time_windows: [{ start_time: '17:00', end_time: '19:30' }],
        weather: ['rain_light']
      },
      effect: { kind: 'fixed', value: 150 },
      surcharge_driver_share: 40,
      stack_group: 'peak',
      priority: 3,
      valid_from: new Date('2026-12-01'),
      valid_until: new Date('2026-12-31'),
      active: false,
      note: 'ajuste'
    })
  })

  it('leaves empty optional parts out, as before', () => {
    const payload = formToInput({ ...emptyState, name: 'Chuva', weather: ['rain_heavy'] })
    expect(payload).toEqual({
      id: undefined,
      name: 'Chuva',
      description: undefined,
      scope: { regions: undefined, ride_types: undefined, vehicle_types: undefined },
      conditions: { days_of_week: undefined, time_windows: undefined, weather: ['rain_heavy'] },
      effect: { kind: 'percent', value: 20 },
      surcharge_driver_share: null,
      stack_group: 'weather',
      priority: 0,
      valid_from: undefined,
      valid_until: undefined,
      active: true,
      note: undefined
    })
  })
})

describe('stack group labels', () => {
  it('names every group the API and its seed use', () => {
    expect(stackGroupLabel('weather')).toBe('Clima')
    expect(stackGroupLabel('time')).toBe('Horário')
    expect(stackGroupLabel('peak')).toBe('Hora de ponta')
    expect(stackGroupLabel('night')).toBe('Noite')
  })

  it('never shows the raw key of an unknown group', () => {
    expect(stackGroupLabel('whatever')).toBe(STACK_GROUP_FALLBACK_LABEL)
  })
})
