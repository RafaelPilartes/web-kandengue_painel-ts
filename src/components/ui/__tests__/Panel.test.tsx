// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Panel } from '../panel'

afterEach(cleanup)

describe('Panel heading row', () => {
  it('centres title and actions when there is no description', () => {
    render(<Panel title="Extracto" actions={<button>x</button>}>c</Panel>)
    expect(screen.getByText('Extracto').parentElement!.parentElement!.className).toContain('items-center')
  })

  it('aligns to the top when there is a description', () => {
    render(<Panel title="T" description="Frase." actions={<button>x</button>}>c</Panel>)
    expect(screen.getByText('T').parentElement!.parentElement!.className).toContain('items-start')
  })
})
