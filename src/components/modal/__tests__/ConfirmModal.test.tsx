// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { StrictMode, useState } from 'react'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'

let AppModal: typeof import('../AppModal').AppModal
let resetScrollLockForTests: typeof import('../AppModal').resetScrollLockForTests
let ConfirmProvider: typeof import('@/hooks/useConfirm').ConfirmProvider
let useConfirm: typeof import('@/hooks/useConfirm').useConfirm

beforeAll(async () => {
  const root = document.createElement('div')
  root.id = 'root'
  document.body.appendChild(root)
  const modal = await import('../AppModal')
  AppModal = modal.AppModal
  resetScrollLockForTests = modal.resetScrollLockForTests
  const hook = await import('@/hooks/useConfirm')
  ConfirmProvider = hook.ConfirmProvider
  useConfirm = hook.useConfirm
})

afterEach(() => {
  cleanup()
  resetScrollLockForTests()
})

const locked = () =>
  document.body.classList.contains('ReactModal__Body--open')

let lastResult: unknown = 'pending'

function Opener({
  options
}: {
  options: Parameters<ReturnType<typeof useConfirm>>[0]
}) {
  const confirm = useConfirm()
  return (
    <button
      type="button"
      onClick={async () => {
        lastResult = 'pending'
        lastResult = await confirm(options)
      }}
    >
      abrir
    </button>
  )
}

function setup(options: Parameters<ReturnType<typeof useConfirm>>[0]) {
  lastResult = 'pending'
  render(
    <StrictMode>
      <ConfirmProvider>
        <Opener options={options} />
      </ConfirmProvider>
    </StrictMode>
  )
  fireEvent.click(screen.getByText('abrir'))
}

const flush = () => act(async () => {})

describe('ConfirmModal', () => {
  it('resolves false on cancel', async () => {
    setup({ title: 'Apagar?', confirmLabel: 'Apagar' })
    fireEvent.click(screen.getByText('Cancelar'))
    await flush()
    expect(lastResult).toBe(false)
    expect(locked()).toBe(false)
  })

  it('resolves true on confirm', async () => {
    setup({ title: 'Aprovar?', confirmLabel: 'Aprovar saque' })
    fireEvent.click(screen.getByText('Aprovar saque'))
    await flush()
    expect(lastResult).toBe(true)
  })

  it('resolves false on Esc', async () => {
    setup({ title: 'Aprovar?', confirmLabel: 'Aprovar saque' })
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape', keyCode: 27 })
    await flush()
    expect(lastResult).toBe(false)
  })

  it('confirms with Enter outside a textarea', async () => {
    setup({ title: 'Aprovar?', confirmLabel: 'Aprovar saque' })
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Enter' })
    await flush()
    expect(lastResult).toBe(true)
  })

  it('blocks confirm until the reason is long enough, then resolves { reason }', async () => {
    setup({
      title: 'Recusar?',
      confirmLabel: 'Recusar pedido',
      tone: 'danger',
      reason: { label: 'Motivo da recusa', hint: 'O motorista vê isto.', minLength: 5 }
    })
    const confirmButton = screen.getByText('Recusar pedido') as HTMLButtonElement
    expect(confirmButton.disabled).toBe(true)
    expect(screen.getByText('O motorista vê isto.')).toBeTruthy()

    const textarea = screen.getByLabelText('Motivo da recusa')
    fireEvent.change(textarea, { target: { value: 'abc' } })
    expect(confirmButton.disabled).toBe(true)
    fireEvent.keyDown(textarea, { key: 'Enter' })
    await flush()
    expect(lastResult).toBe('pending')

    fireEvent.change(textarea, { target: { value: '  documento ilegível ' } })
    expect(confirmButton.disabled).toBe(false)
    fireEvent.click(confirmButton)
    await flush()
    expect(lastResult).toEqual({ reason: 'documento ilegível' })
  })

  it('renders children between description and buttons', () => {
    setup({
      title: 'Rever?',
      confirmLabel: 'Guardar alterações',
      children: <p>pré-visualização</p>
    })
    expect(screen.getByText('pré-visualização')).toBeTruthy()
  })

  it('keeps the page locked over another AppModal until both close', async () => {
    function Both() {
      const [open, setOpen] = useState(true)
      return open ? (
        <AppModal isOpen onClose={() => setOpen(false)} title="Primeiro">
          <Opener options={{ title: 'Sim?', confirmLabel: 'Sim, avançar' }} />
        </AppModal>
      ) : null
    }
    lastResult = 'pending'
    render(
      <StrictMode>
        <ConfirmProvider>
          <Both />
        </ConfirmProvider>
      </StrictMode>
    )
    expect(locked()).toBe(true)
    fireEvent.click(screen.getByText('abrir'))
    expect(screen.getAllByRole('dialog')).toHaveLength(2)

    fireEvent.click(screen.getByText('Cancelar'))
    await flush()
    expect(lastResult).toBe(false)
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
    expect(locked()).toBe(true)

    fireEvent.click(screen.getByLabelText('Fechar'))
    expect(locked()).toBe(false)
  })
})
