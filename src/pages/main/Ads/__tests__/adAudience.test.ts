import { describe, expect, it } from 'vitest'
import { describeAudience } from '../adAudience'
import { describeEndCta } from '../adSummary'

const names = new Map([
  ['luanda', 'Luanda'],
  ['benguela', 'Benguela']
])

describe('describeAudience', () => {
  it('writes regions, customers and rides in plain words', () => {
    expect(
      describeAudience(
        { region_codes: ['luanda', 'benguela'], user_age: 'new', new_user_days: 30, rides: 'without' },
        names
      )
    ).toBe('Luanda, Benguela · clientes novos (até 30 dias) · sem corridas')
  })

  it('an empty audience is everyone', () => {
    expect(describeAudience({}, names)).toBe('Todas as regiões · todos os clientes · com ou sem corridas')
    expect(describeAudience(undefined)).toBe('Todas as regiões · todos os clientes · com ou sem corridas')
  })

  it('uses the lib default of days when none is set', () => {
    expect(describeAudience({ user_age: 'new' })).toContain('até 30 dias')
  })

  it('describes existing customers and customers with rides', () => {
    expect(describeAudience({ user_age: 'existing', new_user_days: 14, rides: 'with' })).toBe(
      'Todas as regiões · clientes antigos (há mais de 14 dias) · com corridas'
    )
  })

  it('shows the code of a region it has no name for', () => {
    expect(describeAudience({ region_codes: ['cabinda'] }, names)).toContain('cabinda')
  })
})

describe('describeEndCta', () => {
  it('describes each kind', () => {
    expect(describeEndCta({ kind: 'apply_promo' }, 'NATAL25')).toContain('NATAL25')
    expect(describeEndCta({ kind: 'open_screen', target: 'ride_moto' })).toContain('Pedir moto-táxi')
    expect(describeEndCta({ kind: 'open_url', url: 'https://a.ao' })).toContain('https://a.ao')
    expect(describeEndCta({ kind: 'whatsapp', phone: '+244923000000', message: 'Olá' })).toContain('Olá')
    expect(describeEndCta({ kind: 'call', phone: '+244923000000' })).toBe('Liga para +244923000000')
    expect(describeEndCta(undefined)).toBe('—')
  })
})
