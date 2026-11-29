// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useForm } from 'react-hook-form'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FormField, SelectField, TextAreaField } from '../field'

afterEach(cleanup)

describe('FormField', () => {
  it('describes the control by its unit and hint', () => {
    render(<FormField label="Por km" unit="Kz/km" hint="Multiplica pela distância." type="number" />)
    const input = screen.getByLabelText('Por km')
    const ids = input.getAttribute('aria-describedby')!.split(' ')
    const text = ids.map(id => document.getElementById(id)?.textContent)
    expect(text).toEqual(['Kz/km', 'Multiplica pela distância.'])
  })

  it('shows the error instead of the hint and marks the control invalid', () => {
    render(<FormField label="Seguro" hint="ajuda" error="Tem de estar entre 0 e 100." unit="%" />)
    expect(screen.getByText('Tem de estar entre 0 e 100.')).toBeTruthy()
    expect(screen.queryByText('ajuda')).toBeNull()
    expect(screen.getByLabelText(/Seguro/).getAttribute('aria-invalid')).toBe('true')
  })

  it('uses the native required attribute so the browser blocks submit', () => {
    render(<FormField label="Nome" required />)
    const input = screen.getByLabelText(/Nome/) as HTMLInputElement
    expect(input.required).toBe(true)
    expect(input.matches(':invalid')).toBe(true)
    expect(screen.getByText('(obrigatório)')).toBeTruthy()
  })

  it('TextAreaField and SelectField are natively required too', () => {
    render(
      <>
        <TextAreaField label="Nota" required />
        <SelectField label="Tipo" required options={[{ value: 'a', label: 'A' }]} placeholder="Escolha" />
      </>
    )
    expect((screen.getByLabelText(/Nota/) as HTMLTextAreaElement).required).toBe(true)
    expect((screen.getByLabelText(/Tipo/) as HTMLSelectElement).required).toBe(true)
  })

  it('works with react-hook-form register, including number values', () => {
    const onSubmit = vi.fn()
    function Form() {
      const { register, handleSubmit } = useForm<{ price: number }>()
      return (
        <form onSubmit={handleSubmit(onSubmit)}>
          <FormField label="Preço" unit="Kz" type="number" {...register('price', { valueAsNumber: true })} />
          <button>Guardar</button>
        </form>
      )
    }
    render(<Form />)
    fireEvent.change(screen.getByLabelText('Preço'), { target: { value: '750' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    return vi.waitFor(() => expect(onSubmit.mock.calls[0][0]).toEqual({ price: 750 }))
  })
})
