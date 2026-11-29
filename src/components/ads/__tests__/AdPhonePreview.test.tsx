// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { AdPhonePreview, CARD_SCRIM } from '../AdPhonePreview'
import type { AdPreviewData } from '../adPreviewData'

afterEach(cleanup)

const base: AdPreviewData = {
  type: 'promo_code',
  title: 'Viaje com 20 %',
  subtitle: 'Só neste Natal',
  body: 'Use o código na próxima corrida.',
  ctaLabel: 'Usar agora',
  imageUrl: 'https://img.test/card.webp',
  imageRatio: 2,
  bgColor: '',
  tone: 'light',
  promoCode: 'NATAL25',
  targetLabel: '',
  sponsor: null,
  slides: [],
  endCtaKind: null,
  validUntil: 'Válido até 31/12/2026'
}

describe('AdPhonePreview', () => {
  it('shows the card with title, subtitle and button, and a neighbour peeking', () => {
    const { container } = render(<AdPhonePreview data={base} />)
    expect(screen.getByText('Viaje com 20 %')).toBeTruthy()
    expect(screen.getByText('Só neste Natal')).toBeTruthy()
    expect(screen.getByText('Usar agora')).toBeTruthy()
    // The card is 2:1, with the image full-bleed.
    const img = container.querySelector('img[src="https://img.test/card.webp"]')
    expect(img?.className).toContain('object-cover')
    expect(img?.parentElement?.className).toContain('aspect-[2/1]')
    expect(img?.parentElement?.className).toContain('rounded-[20px]')
  })

  it('draws the scrim for light text only', () => {
    const { container, rerender } = render(<AdPhonePreview data={base} />)
    const scrim = () =>
      [...container.querySelectorAll<HTMLElement>('div')].some(
        el => el.style.background.includes('rgba(0, 0, 0, 0.55)') || el.getAttribute('style')?.includes('0.55')
      )
    expect(CARD_SCRIM).toContain('rgba(0,0,0,0.55)')
    expect(scrim()).toBe(true)
    rerender(<AdPhonePreview data={{ ...base, tone: 'dark' }} />)
    expect(scrim()).toBe(false)
    // Light text but no image: no scrim either.
    rerender(<AdPhonePreview data={{ ...base, imageUrl: null }} />)
    expect(scrim()).toBe(false)
  })

  it('sizes the card as the app does: phone screen - 48, with a 20 px gutter and a 12 px gap', () => {
    const { container } = render(<AdPhonePreview data={base} />)
    const card = container.querySelector<HTMLElement>('[class*="aspect-[2/1]"]')!
    expect(card.style.width).toBe('296px')
    const row = card.parentElement!
    expect(row.style.paddingLeft).toBe('20px')
    expect(row.style.gap).toBe('12px')
  })

  it('light tone has a white pill with dark text, dark tone a black pill with white text', () => {
    const { rerender } = render(<AdPhonePreview data={base} />)
    const pill = () => screen.getByText('Usar agora')
    expect(pill().style.backgroundColor).toBe('rgb(255, 255, 255)')
    expect(pill().style.color).toBe('rgb(17, 24, 39)')
    rerender(<AdPhonePreview data={{ ...base, tone: 'dark' }} />)
    expect(pill().style.backgroundColor).toBe('rgb(0, 0, 0)')
    expect(pill().style.color).toBe('rgb(255, 255, 255)')
  })

  it('writes placeholders while the form is empty, never "undefined"', () => {
    const { container } = render(
      <AdPhonePreview data={{ ...base, title: '', subtitle: '', ctaLabel: '', imageUrl: null, body: '' }} />
    )
    expect(screen.getByText('O título aparece aqui')).toBeTruthy()
    expect(container.textContent).not.toMatch(/undefined|NaN|\[object/)
  })

  it('promo: the detail has the code box, how to copy it, the validity, and apply + close in the bar', () => {
    render(<AdPhonePreview data={base} />)
    fireEvent.click(screen.getByRole('button', { name: 'Detalhe' }))
    expect(screen.getByText('NATAL25')).toBeTruthy()
    expect(screen.getByText('Toque longo para copiar')).toBeTruthy()
    expect(screen.getByText('Válido até 31/12/2026')).toBeTruthy()
    expect(screen.getByText('Aplicar na próxima corrida').style.backgroundColor).toBe('rgb(224, 33, 45)')
    expect(screen.getByText('Fechar')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Cartão' }))
    expect(screen.queryByText('Aplicar na próxima corrida')).toBeNull()
  })

  it('detail hero takes the ratio of the image, with no fixed height', () => {
    const { container } = render(<AdPhonePreview data={{ ...base, imageRatio: 1.5 }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Detalhe' }))
    const hero = container.querySelector<HTMLElement>('img[src="https://img.test/card.webp"]')!.parentElement!
    expect(hero.style.aspectRatio).toBe('1.5')
    expect(hero.className).not.toContain('230')
  })

  it('partner: "Patrocinado" chip and the logo on the card, and stacked contacts in the detail, site first', () => {
    const data: AdPreviewData = {
      ...base,
      type: 'partner',
      sponsor: { name: 'Banco Atlântico', logoUrl: 'https://img.test/logo.webp', website: 'https://b.ao', whatsapp: '', phone: '+244923000000' }
    }
    const { container } = render(<AdPhonePreview data={data} />)
    expect(screen.getByText('Patrocinado')).toBeTruthy()
    expect(container.querySelector('img[src="https://img.test/logo.webp"]')?.parentElement?.className).toContain('rounded-full')
    fireEvent.click(screen.getByRole('button', { name: 'Detalhe' }))
    const site = screen.getByText('Visitar site')
    expect(site.className).toContain('w-full')
    expect(site.style.backgroundColor).toBe('rgb(224, 33, 45)')
    expect(screen.getByText('Ligar').style.backgroundColor).toBe('')
    expect(screen.queryByText('WhatsApp')).toBeNull()
    // The chip in the detail is the app's: light grey with muted text.
    const chip = screen.getByText('Patrocinado')
    expect(chip.style.backgroundColor).toBe('rgb(243, 244, 246)')
    expect(chip.style.color).toBe('rgb(107, 114, 128)')
  })

  it('app_screen: no detail at all, a caption says where a tap goes', () => {
    render(<AdPhonePreview data={{ ...base, type: 'app_screen', targetLabel: 'Pedir moto-táxi' }} />)
    expect(screen.queryByRole('button', { name: 'Detalhe' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Cartão' })).toBeNull()
    expect(screen.getByText('Ao tocar, abre: Pedir moto-táxi')).toBeTruthy()
  })

  it('story: a "História" chip on the card, and the viewer with one progress segment per slide', () => {
    const data: AdPreviewData = {
      ...base,
      type: 'story',
      slides: [{ url: 'https://img.test/s1.webp' }, { url: 'https://img.test/s2.webp' }, { url: null }],
      endCtaKind: 'open_screen'
    }
    const { container } = render(<AdPhonePreview data={data} />)
    expect(screen.getByText('História', { selector: 'span' })).toBeTruthy()
    // A story has no "Detalhe", it has the viewer.
    expect(screen.queryByRole('button', { name: 'Detalhe' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'História' }))
    expect(container.querySelectorAll('[class*="h-[3px]"]')).toHaveLength(3)
    expect(container.querySelector('img[src="https://img.test/s1.webp"]')).toBeTruthy()
    // The action shows only on the last slide, and the header is the title, with no "K" badge.
    expect(screen.queryByText('Usar agora')).toBeNull()
    expect(screen.getByText('Viaje com 20 %')).toBeTruthy()
    expect(screen.queryByText('K')).toBeNull()
    // Tapping the right side moves on.
    fireEvent.click(screen.getByRole('button', { name: 'Diapositivo seguinte' }))
    expect(container.querySelector('img[src="https://img.test/s2.webp"]')).toBeTruthy()
    expect(screen.queryByText('Usar agora')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Diapositivo seguinte' }))
    expect(screen.getByText('Usar agora')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Diapositivo anterior' }))
    expect(screen.queryByText('Usar agora')).toBeNull()
  })

  it('story with no slides yet still renders', () => {
    render(<AdPhonePreview data={{ ...base, type: 'story', slides: [] }} />)
    fireEvent.click(screen.getByRole('button', { name: 'História' }))
    expect(screen.getByRole('group', { name: /Pré-visualização/ })).toBeTruthy()
  })
})
