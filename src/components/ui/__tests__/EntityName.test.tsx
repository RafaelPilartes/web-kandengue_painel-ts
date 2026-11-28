// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const byId = new Map<string, unknown>()
vi.mock('@/hooks/useEntitiesByIds', () => ({
  useEntitiesByIds: () => ({ byId })
}))
vi.mock('@/components/CopyField', () => ({
  CopyField: ({ value }: { value: string }) => <span data-testid="copy">{value}</span>
}))

import { EntityName } from '../entity-name'

afterEach(() => {
  cleanup()
  byId.clear()
})

describe('EntityName', () => {
  it('shows the name and keeps the id as title', () => {
    byId.set('u1', { name: 'Ana Silva' })
    render(<EntityName collection="users" id="u1" />)
    expect(screen.getByText('Ana Silva').getAttribute('title')).toBe('u1')
  })

  it('keeps the id in the title when there is no name', () => {
    render(<EntityName collection="users" id="u9" />)
    expect(screen.getByText('—').getAttribute('title')).toBe('u9')
  })

  it('shows the id as a copyable field with showId even without a name', () => {
    render(<EntityName collection="users" id="u9" showId />)
    expect(screen.getByTestId('copy').textContent).toBe('u9')
  })
})
