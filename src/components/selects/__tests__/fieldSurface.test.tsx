// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { FormField, SelectField, TextAreaField } from '@/components/ui/field'
import { selectClassNames } from '../selectClassNames'

const light = (cls: string | undefined) =>
  (cls ?? '').split(/\s+/).includes('bg-light')

afterEach(cleanup)

describe('field surfaces in light mode', () => {
  it('gives the text input, textarea and native select the surface background', () => {
    render(
      <>
        <FormField label="Nome" />
        <TextAreaField label="Notas" />
        <SelectField label="Estado" options={[{ value: 'a', label: 'A' }]} />
      </>
    )
    expect(light(screen.getByLabelText('Nome').className)).toBe(true)
    expect(light(screen.getByLabelText('Notas').className)).toBe(true)
    expect(light(screen.getByLabelText('Estado').className)).toBe(true)
  })

  it('gives the react-select control and menu the surface background', () => {
    const cn = selectClassNames<{ value: string }>()
    const control = cn.control!({ isFocused: false, isDisabled: false } as never)
    expect(light(control)).toBe(true)
    expect(light(cn.menu!({} as never))).toBe(true)
  })

  it('has no global .react-select__* rule that would override those utilities', () => {
    const css = readFileSync('src/styles/global.css', 'utf8')
    expect(css).not.toMatch(/^\s*\.react-select__[\w-]*\s*[{,]/m)
  })
})
