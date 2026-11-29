import { describe, expect, it } from 'vitest'
import { AD_TEXT_LIMITS } from '@rafaelpilartes/kandengue-shared/constants'
import type { AdImage } from '@rafaelpilartes/kandengue-shared/interfaces'
import type { AdEntity } from '@/core/entities/Ad'
import {
  adToFormState,
  buildAdPayload,
  buildDuplicatePayload,
  normalizeAdPhone,
  PHONE_ERROR,
  copyName,
  emptyAdForm,
  errorLabel,
  summariseErrors,
  usesPromoCode,
  validateAdForm,
  type AdFormState
} from '../adFormModel'

const image = (name: string): AdImage => ({
  url: `https://img.test/${name}.webp`,
  path: `ads/key/${name}.webp`,
  width: 1200,
  height: 600
})

const NOW = new Date('2026-12-01T10:20:00Z')

/** A form that passes for the given type. */
function validForm(type: AdFormState['type'], extra: Partial<AdFormState> = {}): AdFormState {
  const base: AdFormState = {
    ...emptyAdForm(NOW),
    type,
    internal_name: 'Natal 2026',
    title: 'Viaje com 20 %',
    cta_label: 'Usar agora',
    card_image: image('card')
  }
  const byType: Partial<Record<AdFormState['type'], Partial<AdFormState>>> = {
    promo_code: { promo_code: 'natal25' },
    app_screen: { target: 'ride_moto' },
    partner: { sponsor_name: 'Banco', sponsor_website: 'https://banco.ao' },
    story: {
      slides: [{ key: 's1', image: image('s1'), duration_s: '5' }],
      end_cta_kind: 'open_screen',
      end_cta_target: 'help'
    }
  }
  return { ...base, ...byType[type], ...extra }
}

describe('emptyAdForm', () => {
  it('starts at the next full hour on the Luanda clock and runs 30 days', () => {
    const form = emptyAdForm(NOW) // 10:20 UTC = 11:20 Luanda
    expect(form.start_at).toBe('2026-12-01T12:00')
    expect(form.end_at).toBe('2026-12-31T12:00')
    expect(form.status).toBe('draft')
    expect(form.priority).toBe('50')
  })
})

describe('validateAdForm', () => {
  it('passes a complete form of every type', () => {
    for (const type of ['promo_code', 'app_screen', 'partner', 'story'] as const) {
      expect(validateAdForm(validForm(type), { promoCodeKnown: true }), type).toEqual({})
    }
  })

  it('asks for the shared content', () => {
    const errors = validateAdForm(emptyAdForm(NOW), { promoCodeKnown: true })
    expect(Object.keys(errors)).toEqual(
      expect.arrayContaining(['internal_name', 'title', 'cta_label', 'card_image', 'promo_code'])
    )
  })

  it('holds the text limits of the lib', () => {
    const form = validForm('app_screen', {
      internal_name: 'x'.repeat(AD_TEXT_LIMITS.internal_name + 1),
      title: 'x'.repeat(AD_TEXT_LIMITS.title + 1),
      subtitle: 'x'.repeat(AD_TEXT_LIMITS.subtitle + 1),
      body: 'x'.repeat(AD_TEXT_LIMITS.body + 1),
      cta_label: 'x'.repeat(AD_TEXT_LIMITS.cta_label + 1)
    })
    expect(Object.keys(validateAdForm(form))).toEqual(
      expect.arrayContaining(['internal_name', 'title', 'subtitle', 'body', 'cta_label'])
    )
    // Exactly at the limit is fine.
    expect(
      validateAdForm(validForm('app_screen', { title: 'x'.repeat(AD_TEXT_LIMITS.title) }))
    ).toEqual({})
  })

  it('checks the background colour', () => {
    expect(validateAdForm(validForm('app_screen', { bg_color: 'red' })).bg_color).toBeDefined()
    expect(validateAdForm(validForm('app_screen', { bg_color: '#e0212d' })).bg_color).toBeUndefined()
    expect(validateAdForm(validForm('app_screen', { bg_color: '' })).bg_color).toBeUndefined()
  })

  describe('promo_code', () => {
    it('needs a code the lookup confirmed', () => {
      expect(validateAdForm(validForm('promo_code', { promo_code: '' })).promo_code).toMatch(/Indique/)
      expect(validateAdForm(validForm('promo_code'), { promoCodeKnown: false }).promo_code).toMatch(/não existe/)
      expect(validateAdForm(validForm('promo_code'), { promoCodeKnown: null }).promo_code).toMatch(/Aguarde/)
      expect(validateAdForm(validForm('promo_code'), { promoCodeKnown: true }).promo_code).toBeUndefined()
    })
  })

  describe('app_screen', () => {
    it('needs a destination', () => {
      expect(validateAdForm(validForm('app_screen', { target: '' })).target).toBeDefined()
    })
  })

  describe('partner', () => {
    it('needs a name and at least one contact', () => {
      const none = validateAdForm(validForm('partner', { sponsor_name: '', sponsor_website: '' }))
      expect(none.sponsor_name).toBeDefined()
      expect(none.sponsor_contact).toBeDefined()
    })

    it('any one contact is enough', () => {
      for (const extra of [
        { sponsor_website: 'https://a.ao' },
        { sponsor_website: '', sponsor_whatsapp: '+244 923 000 000' },
        { sponsor_website: '', sponsor_phone: '923000000' }
      ]) {
        expect(validateAdForm(validForm('partner', extra)).sponsor_contact).toBeUndefined()
      }
    })

    it('the site must be https, and phones need real digits', () => {
      expect(validateAdForm(validForm('partner', { sponsor_website: 'http://a.ao' })).sponsor_website).toBeDefined()
      expect(validateAdForm(validForm('partner', { sponsor_website: 'a.ao' })).sponsor_website).toBeDefined()
      expect(validateAdForm(validForm('partner', { sponsor_whatsapp: 'abc' })).sponsor_whatsapp).toBeDefined()
      expect(validateAdForm(validForm('partner', { sponsor_phone: '123' })).sponsor_phone).toBeDefined()
    })
  })

  describe('story', () => {
    const slide = (key: string, seconds = '5') => ({ key, image: image(key), duration_s: seconds })

    it('needs 1 to 6 slides', () => {
      expect(validateAdForm(validForm('story', { slides: [] })).slides).toBeDefined()
      expect(
        validateAdForm(validForm('story', { slides: Array.from({ length: 7 }, (_, i) => slide(`s${i}`)) })).slides
      ).toBeDefined()
      expect(
        validateAdForm(validForm('story', { slides: Array.from({ length: 6 }, (_, i) => slide(`s${i}`)) })).slides
      ).toBeUndefined()
    })

    it('each slide needs its image and 2 to 15 seconds', () => {
      const errors = validateAdForm(
        validForm('story', {
          slides: [
            { key: 'a', image: null, duration_s: '5' },
            slide('b', '1'),
            slide('c', '16'),
            slide('d', ''),
            slide('e', '2'),
            slide('f', '15')
          ]
        })
      )
      expect(errors.slide_0).toBeDefined()
      expect(errors.slide_1_duration).toBeDefined()
      expect(errors.slide_2_duration).toBeDefined()
      expect(errors.slide_3_duration).toBeDefined()
      expect(errors.slide_4_duration).toBeUndefined()
      expect(errors.slide_5_duration).toBeUndefined()
    })

    it('needs a final action, with what that kind needs', () => {
      expect(validateAdForm(validForm('story', { end_cta_kind: '' })).end_cta_kind).toBeDefined()
      expect(validateAdForm(validForm('story', { end_cta_kind: 'open_screen', end_cta_target: '' })).end_cta_target).toBeDefined()
      expect(validateAdForm(validForm('story', { end_cta_kind: 'open_url', end_cta_url: 'http://x.ao' })).end_cta_url).toBeDefined()
      expect(validateAdForm(validForm('story', { end_cta_kind: 'open_url', end_cta_url: 'https://x.ao' })).end_cta_url).toBeUndefined()
      expect(validateAdForm(validForm('story', { end_cta_kind: 'whatsapp', end_cta_phone: '' })).end_cta_phone).toBeDefined()
      expect(validateAdForm(validForm('story', { end_cta_kind: 'call', end_cta_phone: '+244923000000' })).end_cta_phone).toBeUndefined()
    })

    it('"apply a code" needs a code that exists', () => {
      const form = validForm('story', { end_cta_kind: 'apply_promo', promo_code: 'NATAL25' })
      expect(usesPromoCode(form)).toBe(true)
      expect(validateAdForm(form, { promoCodeKnown: false }).promo_code).toBeDefined()
      expect(validateAdForm(form, { promoCodeKnown: true }).promo_code).toBeUndefined()
      // …and another kind does not ask for one.
      expect(validateAdForm(validForm('story')).promo_code).toBeUndefined()
    })
  })

  describe('audience, calendar and priority', () => {
    it('days only matter when the customers are not "all"', () => {
      expect(validateAdForm(validForm('app_screen', { user_age: 'any', new_user_days: 'abc' })).new_user_days).toBeUndefined()
      expect(validateAdForm(validForm('app_screen', { user_age: 'new', new_user_days: '0' })).new_user_days).toBeDefined()
      expect(validateAdForm(validForm('app_screen', { user_age: 'new', new_user_days: '30' })).new_user_days).toBeUndefined()
    })

    it('the end has to be after the start, and both have to be real dates', () => {
      expect(
        validateAdForm(validForm('app_screen', { start_at: '2026-12-10T10:00', end_at: '2026-12-10T10:00' })).end_at
      ).toMatch(/posterior/)
      expect(
        validateAdForm(validForm('app_screen', { start_at: '2026-12-10T10:00', end_at: '2026-12-09T10:00' })).end_at
      ).toBeDefined()
      const missing = validateAdForm(validForm('app_screen', { start_at: '', end_at: '' }))
      expect(missing.start_at).toBeDefined()
      expect(missing.end_at).toBeDefined()
    })

    it('priority is a whole number from 0 to 100', () => {
      for (const bad of ['', '-1', '101', '5.5', 'x']) {
        expect(validateAdForm(validForm('app_screen', { priority: bad })).priority, bad).toBeDefined()
      }
      for (const good of ['0', '50', '100']) {
        expect(validateAdForm(validForm('app_screen', { priority: good })).priority, good).toBeUndefined()
      }
    })
  })
})

describe('buildAdPayload', () => {
  it('sends the dates as ISO, read on the Luanda clock', () => {
    const payload = buildAdPayload(
      validForm('app_screen', { start_at: '2026-12-10T09:30', end_at: '2026-12-20T00:00' }),
      'active'
    )
    expect(payload.start_at).toBe('2026-12-10T08:30:00.000Z')
    expect(payload.end_at).toBe('2026-12-19T23:00:00.000Z')
    expect(payload.status).toBe('active')
  })

  it('sends only the fields of the chosen type', () => {
    const noisy = {
      promo_code: 'NATAL25',
      target: 'help' as const,
      sponsor_name: 'Banco',
      sponsor_website: 'https://b.ao',
      slides: [{ key: 'a', image: image('a'), duration_s: '5' }],
      end_cta_kind: 'call' as const,
      end_cta_phone: '+244923000000'
    }
    const promo = buildAdPayload(validForm('promo_code', noisy), 'draft')
    expect(promo.promo_code).toBe('NATAL25')
    expect(promo).not.toHaveProperty('target')
    expect(promo).not.toHaveProperty('sponsor')
    expect(promo).not.toHaveProperty('slides')
    expect(promo).not.toHaveProperty('end_cta')

    const screen = buildAdPayload(validForm('app_screen', noisy), 'draft')
    expect(screen.target).toBe('help')
    expect(screen).not.toHaveProperty('promo_code')

    const partner = buildAdPayload(validForm('partner', noisy), 'draft')
    expect(partner.sponsor).toEqual({ name: 'Banco', website: 'https://b.ao' })
    expect(partner).not.toHaveProperty('slides')

    const story = buildAdPayload(validForm('story', noisy), 'draft')
    expect(story.slides).toEqual([{ image: image('a'), duration_ms: 5000 }])
    expect(story.end_cta).toEqual({ kind: 'call', phone: '244923000000' })
    expect(story).not.toHaveProperty('promo_code')
    expect(story).not.toHaveProperty('sponsor')
  })

  it('a story whose final action applies a code also sends the code', () => {
    const payload = buildAdPayload(
      validForm('story', { end_cta_kind: 'apply_promo', promo_code: ' natal25 ' }),
      'draft'
    )
    expect(payload.promo_code).toBe('NATAL25')
    expect(payload.end_cta).toEqual({ kind: 'apply_promo' })
  })

  it('leaves out empty optionals and cleans phones', () => {
    const payload = buildAdPayload(
      validForm('partner', {
        subtitle: '  ',
        body: '',
        bg_color: '',
        sponsor_website: '',
        sponsor_whatsapp: '+244 923 000 000',
        sponsor_phone: ''
      }),
      'draft'
    )
    expect(payload).not.toHaveProperty('subtitle')
    expect(payload).not.toHaveProperty('body')
    expect(payload).not.toHaveProperty('bg_color')
    expect(payload.sponsor).toEqual({ name: 'Banco', whatsapp: '244923000000' })
  })

  it('builds the audience: no regions means the key is left out', () => {
    const open = buildAdPayload(validForm('app_screen'), 'draft')
    expect(open.audience).toEqual({ user_age: 'any', rides: 'any' })
    const narrow = buildAdPayload(
      validForm('app_screen', { region_codes: ['luanda'], user_age: 'new', new_user_days: '14', rides: 'without' }),
      'draft'
    )
    expect(narrow.audience).toEqual({ region_codes: ['luanda'], user_age: 'new', new_user_days: 14, rides: 'without' })
  })

  it('serialises the whatsapp message of a story action only when there is one', () => {
    const plain = buildAdPayload(validForm('story', { end_cta_kind: 'whatsapp', end_cta_phone: '923 000 000' }), 'draft')
    expect(plain.end_cta).toEqual({ kind: 'whatsapp', phone: '244923000000' })
    const withText = buildAdPayload(
      validForm('story', { end_cta_kind: 'whatsapp', end_cta_phone: '923000000', end_cta_message: ' Olá ' }),
      'draft'
    )
    expect(withText.end_cta).toEqual({ kind: 'whatsapp', phone: '244923000000', message: 'Olá' })
  })
})

describe('edit and duplicate', () => {
  const ad: AdEntity = {
    id: 'ad1',
    type: 'story',
    status: 'active',
    internal_name: 'História de Natal',
    title: 'Natal',
    subtitle: 'Sub',
    cta_label: 'Ver',
    card_image: image('card'),
    bg_color: '#112233',
    text_tone: 'dark',
    start_at: new Date('2026-12-01T08:00:00Z'),
    end_at: new Date('2026-12-31T08:00:00Z'),
    priority: 70,
    audience: { region_codes: ['luanda'], user_age: 'existing', new_user_days: 10, rides: 'with' },
    slides: [{ image: image('s1'), duration_ms: 7500 }],
    end_cta: { kind: 'whatsapp', phone: '244923000000', message: 'Olá' },
    created_by: 'adm',
    created_at: new Date('2026-11-20T08:00:00Z'),
    stats_total: { views: 10, clicks: 1, cta_clicks: 0, story_completions: 3 }
  }

  it('adToFormState and back gives the same body', () => {
    const form = adToFormState(ad)
    expect(form.start_at).toBe('2026-12-01T09:00')
    expect(form.slides[0].duration_s).toBe('7.5')
    const payload = buildAdPayload(form, ad.status)
    expect(payload.start_at).toBe(ad.start_at.toISOString())
    expect(payload.end_at).toBe(ad.end_at.toISOString())
    expect(payload.slides).toEqual([{ image: image('s1'), duration_ms: 7500 }])
    expect(payload.end_cta).toEqual(ad.end_cta)
    expect(payload.audience).toEqual(ad.audience)
    expect(payload.bg_color).toBe('#112233')
    expect(payload.priority).toBe(70)
  })

  it('a duplicate is a draft with "(cópia)" and everything else the same', () => {
    const copy = buildDuplicatePayload(ad)
    expect(copy.status).toBe('draft')
    expect(copy.internal_name).toBe('História de Natal (cópia)')
    expect(copy.title).toBe(ad.title)
    expect(copy.start_at).toBe(ad.start_at.toISOString())
    expect(copy.end_at).toBe(ad.end_at.toISOString())
    expect(copy.slides).toEqual([{ image: image('s1'), duration_ms: 7500 }])
    // What the server owns is not in the body.
    for (const key of ['id', 'created_by', 'created_at', 'stats_total', 'updated_at']) {
      expect(copy).not.toHaveProperty(key)
    }
  })

  it('copyName stays inside the limit of the field', () => {
    const long = 'x'.repeat(AD_TEXT_LIMITS.internal_name)
    const name = copyName(long)
    expect(name.length).toBeLessThanOrEqual(AD_TEXT_LIMITS.internal_name)
    expect(name.endsWith(' (cópia)')).toBe(true)
    expect(copyName('Curto')).toBe('Curto (cópia)')
  })
})

describe('error labels', () => {
  it('names the field, including slides', () => {
    expect(errorLabel('title')).toBe('Título')
    expect(errorLabel('slide_0')).toBe('Diapositivo 1')
    expect(errorLabel('slide_2_duration')).toBe('Diapositivo 3: duração')
    expect(summariseErrors({ title: 'Indique o título.', cta_label: undefined })).toEqual([
      'Título: Indique o título.'
    ])
  })

  it('normalizeAdPhone mirrors the API: 9XXXXXXXX or 2XXXXXXXX, with or without 244 / +, spaces and dashes', () => {
    expect(normalizeAdPhone('923 456 789')).toBe('244923456789')
    expect(normalizeAdPhone('+244 923-456-789')).toBe('244923456789')
    expect(normalizeAdPhone('(244) 923456789')).toBe('244923456789')
    expect(normalizeAdPhone('244222123456')).toBe('244222123456')
    expect(normalizeAdPhone('222123456')).toBe('244222123456')
  })

  it('normalizeAdPhone rejects what the API rejects', () => {
    for (const bad of ['', 'abc', '123', '123456789', '+351 912 345 678', '9234567890', '92345678', '24492345678', '+1234567890123']) {
      expect(normalizeAdPhone(bad), bad).toBeNull()
    }
  })

  it('phones the API would refuse are refused in the form, with the one sentence', () => {
    const e = validateAdForm(validForm('partner', { sponsor_whatsapp: '+351 912 345 678', sponsor_phone: '123456789' }))
    expect(e.sponsor_whatsapp).toBe(PHONE_ERROR)
    expect(e.sponsor_phone).toBe(PHONE_ERROR)
    expect(PHONE_ERROR).toBe('Indique um número angolano (ex.: 923 456 789).')
  })
})
