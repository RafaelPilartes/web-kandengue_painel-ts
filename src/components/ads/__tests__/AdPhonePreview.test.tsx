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
  bgColor: '',
  tone: 'light',
  promoCode: 'NATAL25',
  targetLabel: '',
  sponsor: null,
  slides: [],
  endCtaKind: null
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

  it('promo: the detail shows the code and the apply button', () => {
    render(<AdPhonePreview data={base} />)
    fireEvent.click(screen.getByRole('button', { name: 'Detalhe' }))
    expect(screen.getByText('NATAL25')).toBeTruthy()
    expect(screen.getByText('Aplicar na próxima corrida')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Cartão' }))
    expect(screen.queryByText('Aplicar na próxima corrida')).toBeNull()
  })

  it('partner: "Patrocinado" chip and the logo on the card, and the contacts that exist in the detail', () => {
    const data: AdPreviewData = {
      ...base,
      type: 'partner',
      sponsor: { name: 'Banco Atlântico', logoUrl: 'https://img.test/logo.webp', website: 'https://b.ao', whatsapp: '', phone: '+244923000000' }
    }
    const { container } = render(<AdPhonePreview data={data} />)
    expect(screen.getByText('Patrocinado')).toBeTruthy()
    expect(container.querySelector('img[src="https://img.test/logo.webp"]')?.parentElement?.className).toContain('rounded-full')
    fireEvent.click(screen.getByRole('button', { name: 'Detalhe' }))
    expect(screen.getByText('Visitar site')).toBeTruthy()
    expect(screen.getByText('Ligar')).toBeTruthy()
    expect(screen.queryByText('WhatsApp')).toBeNull()
  })

  it('app_screen: the detail has the button and says where it goes', () => {
    render(<AdPhonePreview data={{ ...base, type: 'app_screen', targetLabel: 'Pedir moto-táxi' }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Detalhe' }))
    expect(screen.getByText('Abre: Pedir moto-táxi')).toBeTruthy()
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
    expect(screen.getByText('Usar agora')).toBeTruthy()
    // Tapping the right side moves on.
    fireEvent.click(screen.getByRole('button', { name: 'Diapositivo seguinte' }))
    expect(container.querySelector('img[src="https://img.test/s2.webp"]')).toBeTruthy()
  })

  it('story with no slides yet still renders', () => {
    render(<AdPhonePreview data={{ ...base, type: 'story', slides: [] }} />)
    fireEvent.click(screen.getByRole('button', { name: 'História' }))
    expect(screen.getByRole('group', { name: /Pré-visualização/ })).toBeTruthy()
  })
})
