// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { StrictMode, useState } from 'react'
import { MemoryRouter, Link } from 'react-router-dom'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { ConfirmModal } from '../ConfirmModal'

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
  vi.restoreAllMocks()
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
  pastOpenGuard()
}

/** OK ignores clicks in the first 300 ms; tests skip ahead instead of waiting. */
function pastOpenGuard() {
  const real = performance.now.bind(performance)
  vi.spyOn(performance, 'now').mockImplementation(() => real() + 1000)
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

  it('does not render an empty body band for a plain confirm', () => {
    setup({ title: 'Apagar?', description: 'Não se desfaz.', confirmLabel: 'Apagar' })
    const dialog = screen.getByRole('dialog')
    expect(dialog.querySelector('.overflow-y-auto')).toBeNull()
    expect(screen.getByText('Não se desfaz.')).toBeTruthy()
    expect(screen.getByText('Apagar')).toBeTruthy()
  })

  it('keeps the body when there are children', () => {
    setup({ title: 'Rever?', confirmLabel: 'Guardar', children: <p>diff</p> })
    expect(screen.getByRole('dialog').querySelector('.overflow-y-auto')).not.toBeNull()
  })

  it('lets children use the router when the provider is inside it', () => {
    function Opens() {
      const confirm = useConfirm()
      return (
        <button type="button" onClick={() => void confirm({
          title: 'Ver?', confirmLabel: 'Ver', children: <Link to="/x">ir</Link>
        })}>abrir</button>
      )
    }
    render(
      <MemoryRouter>
        <ConfirmProvider>
          <Opens />
        </ConfirmProvider>
      </MemoryRouter>
    )
    fireEvent.click(screen.getByText('abrir'))
    expect(screen.getByText('ir').getAttribute('href')).toBe('/x')
  })

  it('busy disables the confirm button and Enter does not resolve', () => {
    const onResolve = vi.fn()
    render(<ConfirmModal isOpen busy title="A gravar" confirmLabel="Guardar" onResolve={onResolve} />)
    pastOpenGuard()
    const ok = screen.getByText('Guardar').closest('button') as HTMLButtonElement
    expect(ok.disabled).toBe(true)
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Enter' })
    fireEvent.click(ok)
    expect(onResolve).not.toHaveBeenCalled()
  })

  it('shows the error and stays open', () => {
    const onResolve = vi.fn()
    render(<ConfirmModal isOpen error="Falhou ao gravar." title="T" confirmLabel="Guardar" onResolve={onResolve} />)
    expect(screen.getByRole('alert').textContent).toBe('Falhou ao gravar.')
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(onResolve).not.toHaveBeenCalled()
  })

  it('pre-fills the reason from defaultValue', () => {
    render(
      <ConfirmModal isOpen title="T" confirmLabel="Guardar" onResolve={() => {}}
        reason={{ label: 'Nota para o registo', defaultValue: 'já escrita' }} />
    )
    expect((screen.getByLabelText('Nota para o registo') as HTMLTextAreaElement).value).toBe('já escrita')
  })

  it('ignores a repeated Enter', async () => {
    setup({ title: 'Aprovar?', confirmLabel: 'Aprovar saque' })
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Enter', repeat: true })
    await flush()
    expect(lastResult).toBe('pending')
  })

  it('ignores a click on OK right after opening', () => {
    const onResolve = vi.fn()
    render(<ConfirmModal isOpen title="T" confirmLabel="Guardar" onResolve={onResolve} />)
    fireEvent.click(screen.getByText('Guardar'))
    expect(onResolve).not.toHaveBeenCalled()
  })

  it('a second request does not inherit the reason typed in the first', async () => {
    function Two() {
      const confirm = useConfirm()
      return (
        <>
          <button type="button" onClick={() => void confirm({ title: 'Um', confirmLabel: 'A', reason: { label: 'Motivo um' } })}>um</button>
          <button type="button" onClick={() => void confirm({ title: 'Dois', confirmLabel: 'B', reason: { label: 'Motivo dois' } })}>dois</button>
        </>
      )
    }
    render(<ConfirmProvider><Two /></ConfirmProvider>)
    fireEvent.click(screen.getByText('um'))
    fireEvent.change(screen.getByLabelText('Motivo um'), { target: { value: 'escrito' } })
    fireEvent.click(screen.getByText('dois'))
    await flush()
    expect((screen.getByLabelText('Motivo dois') as HTMLTextAreaElement).value).toBe('')
  })

  describe('reason presets', () => {
    const presets = ['Foto desfocada', 'Documento fora da validade']
    const reason = { label: 'Motivo da recusa', minLength: 5, presets }

    it('a chip fills the empty textarea, which stays editable', async () => {
      setup({ title: 'Recusar?', confirmLabel: 'Recusar', reason })
      const textarea = screen.getByLabelText('Motivo da recusa') as HTMLTextAreaElement
      fireEvent.click(screen.getByText('Foto desfocada'))
      expect(textarea.value).toBe('Foto desfocada')
      fireEvent.change(textarea, { target: { value: 'Foto desfocada, a matrícula não se lê' } })
      fireEvent.click(screen.getByText('Recusar', { selector: 'button' }))
      await flush()
      expect(lastResult).toEqual({ reason: 'Foto desfocada, a matrícula não se lê' })
    })

    it('another chip replaces a preset but is appended to the admin\'s own text', () => {
      setup({ title: 'Recusar?', confirmLabel: 'Recusar', reason })
      const textarea = screen.getByLabelText('Motivo da recusa') as HTMLTextAreaElement
      fireEvent.click(screen.getByText('Foto desfocada'))
      fireEvent.click(screen.getByText('Documento fora da validade'))
      expect(textarea.value).toBe('Documento fora da validade')
      fireEvent.change(textarea, { target: { value: 'Verificar de novo' } })
      fireEvent.click(screen.getByText('Foto desfocada'))
      expect(textarea.value).toBe('Verificar de novo. Foto desfocada')
    })

    it('the minimum length still applies when the chip is shorter', () => {
      setup({
        title: 'Recusar?',
        confirmLabel: 'Recusar',
        reason: { label: 'Motivo da recusa', minLength: 20, presets: ['Curto'] }
      })
      fireEvent.click(screen.getByText('Curto'))
      expect((screen.getByText('Recusar', { selector: 'button' }) as HTMLButtonElement).disabled).toBe(true)
    })

    it('renders no chips without presets', () => {
      setup({ title: 'Recusar?', confirmLabel: 'Recusar', reason: { label: 'Motivo da recusa' } })
      expect(screen.queryByRole('group', { name: 'Motivos frequentes' })).toBeNull()
    })
  })
})
