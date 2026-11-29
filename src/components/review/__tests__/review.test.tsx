// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { ConfirmProvider } from '@/hooks/useConfirm'
import { resetScrollLockForTests } from '@/components/modal/AppModal'
import { REJECTION_REASON_MIN_LENGTH } from '@/constants/reviewReasons'
import { MediaGallery } from '../MediaGallery'
import type { MediaItem } from '../MediaGallery'
import { ReviewCard, ReviewGrid } from '../ReviewCard'
import { ReviewDrawer } from '../ReviewDrawer'

beforeAll(() => {
  const root = document.createElement('div')
  root.id = 'root'
  document.body.appendChild(root)
})

afterEach(() => {
  vi.restoreAllMocks()
  cleanup()
  resetScrollLockForTests()
})

const flush = () => act(async () => {})
const pastOpenGuard = () => {
  const real = performance.now.bind(performance)
  vi.spyOn(performance, 'now').mockImplementation(() => real() + 1000)
}

const items: MediaItem[] = [
  { url: 'https://x.test/a.jpg', label: 'Viatura' },
  { url: 'https://x.test/b.jpg', label: 'Seguro' },
  { url: 'https://x.test/c.pdf', label: 'Título' },
  { url: 'https://x.test/d.jpg', label: 'Livrete' }
]

describe('MediaGallery', () => {
  it('shows the empty label when there is nothing', () => {
    render(<MediaGallery items={[]} emptyLabel="Nada aqui" />)
    expect(screen.getByText('Nada aqui')).toBeTruthy()
  })

  it('opens the viewer at the clicked image with the counter', () => {
    render(<MediaGallery items={items} />)
    fireEvent.click(screen.getByLabelText('Ampliar Seguro'))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('2 de 3')).toBeTruthy()
    expect(within(dialog).getByAltText('Seguro')).toBeTruthy()
    const link = within(dialog).getByText('Abrir original').closest('a')!
    expect(link.getAttribute('href')).toBe('https://x.test/b.jpg')
    expect(link.getAttribute('target')).toBe('_blank')
  })

  it('moves with the buttons and the arrow keys, and stops at the ends', () => {
    render(<MediaGallery items={items} />)
    fireEvent.click(screen.getByLabelText('Ampliar Viatura'))
    const dialog = () => screen.getByRole('dialog')
    expect(within(dialog()).getByText('1 de 3')).toBeTruthy()
    expect((within(dialog()).getByLabelText('Imagem anterior') as HTMLButtonElement).disabled).toBe(true)

    fireEvent.click(within(dialog()).getByLabelText('Imagem seguinte'))
    expect(within(dialog()).getByText('2 de 3')).toBeTruthy()

    fireEvent.keyDown(document, { key: 'ArrowRight' })
    expect(within(dialog()).getByText('3 de 3')).toBeTruthy()
    expect(within(dialog()).getByAltText('Livrete')).toBeTruthy()
    fireEvent.keyDown(document, { key: 'ArrowRight' })
    expect(within(dialog()).getByText('3 de 3')).toBeTruthy()

    fireEvent.keyDown(document, { key: 'ArrowLeft' })
    expect(within(dialog()).getByText('2 de 3')).toBeTruthy()
  })

  it('closes with Esc and with the close button', () => {
    render(<MediaGallery items={items} />)
    fireEvent.click(screen.getByLabelText('Ampliar Viatura'))
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape', code: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()

    fireEvent.click(screen.getByLabelText('Ampliar Viatura'))
    fireEvent.click(screen.getByLabelText('Fechar'))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('toggles between fit and real size', () => {
    render(<MediaGallery items={items} />)
    fireEvent.click(screen.getByLabelText('Ampliar Viatura'))
    fireEvent.click(screen.getByText('Tamanho real'))
    expect(screen.getByText('Ajustar ao ecrã')).toBeTruthy()
  })

  it('a PDF is a link to a new tab and never opens the viewer', () => {
    render(<MediaGallery items={items} />)
    const pdf = screen.getByLabelText('Abrir Título (PDF) num novo separador')
    expect(pdf.getAttribute('href')).toBe('https://x.test/c.pdf')
    expect(pdf.getAttribute('target')).toBe('_blank')
    fireEvent.click(pdf)
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe('ReviewCard', () => {
  it('opens the detail on click and keeps an accessible name', () => {
    const onOpen = vi.fn()
    render(
      <ReviewGrid>
        <ReviewCard
          title="LD-12-34-AB"
          subtitle="Toyota Corolla"
          status={<span>Pendente</span>}
          date="Submetida a 12 Nov"
          label="Abrir viatura LD-12-34-AB"
          onOpen={onOpen}
        />
      </ReviewGrid>
    )
    const card = screen.getByRole('button', { name: /^Abrir viatura LD-12-34-AB/ })
    expect(card.textContent).toContain('Toyota Corolla')
    fireEvent.click(card)
    expect(onOpen).toHaveBeenCalledTimes(1)
  })
})

function Drawer({
  onApprove = vi.fn(async () => {}),
  onReject = vi.fn(async () => {}),
  withReject = true,
  reasonMaxLength
}: {
  onApprove?: () => Promise<void>
  onReject?: (reason: string) => Promise<void>
  withReject?: boolean
  reasonMaxLength?: number
}) {
  return (
    <ConfirmProvider>
      <ReviewDrawer
        isOpen
        onClose={() => {}}
        title="Viatura LD-12-34-AB"
        status={<span>Pendente</span>}
        media={items.slice(0, 2)}
        previousRejection={{ reason: 'Foto escura' }}
        decision={{
          approveLabel: 'Validar viatura',
          ...(withReject
            ? {
                rejectLabel: 'Recusar viatura',
                rejectConfirm: { title: 'Recusar a viatura LD-12-34-AB?' },
                onReject
              }
            : {}),
          approveConfirm: { title: 'Validar a viatura LD-12-34-AB?' },
          reasonHint: 'É isto que o motorista lê na app.',
          presets: ['Foto desfocada ou ilegível', 'Documento fora da validade'],
          reasonMaxLength,
          onApprove,
          isPending: false
        }}
      >
        <p>Dados</p>
      </ReviewDrawer>
    </ConfirmProvider>
  )
}

describe('ReviewDrawer decision', () => {
  it('shows the previous rejection and the data', () => {
    render(<Drawer />)
    expect(screen.getByText('Foto escura')).toBeTruthy()
    expect(screen.getByText('Dados')).toBeTruthy()
  })

  it('approving asks for confirmation first', async () => {
    const onApprove = vi.fn(async () => {})
    render(<Drawer onApprove={onApprove} />)
    fireEvent.click(screen.getByRole('button', { name: 'Validar viatura' }))
    await flush()
    expect(onApprove).not.toHaveBeenCalled()
    pastOpenGuard()
    const confirmDialog = screen.getByText('Validar a viatura LD-12-34-AB?').closest('[role=dialog]') as HTMLElement
    fireEvent.click(within(confirmDialog).getByRole('button', { name: 'Validar viatura' }))
    await flush()
    expect(onApprove).toHaveBeenCalledTimes(1)
  })

  it('cancelling the approval writes nothing', async () => {
    const onApprove = vi.fn(async () => {})
    render(<Drawer onApprove={onApprove} />)
    fireEvent.click(screen.getByRole('button', { name: 'Validar viatura' }))
    await flush()
    fireEvent.click(screen.getByText('Cancelar'))
    await flush()
    expect(onApprove).not.toHaveBeenCalled()
  })

  it('rejecting needs a reason of at least the minimum length; a preset fills it', async () => {
    const onReject = vi.fn(async () => {})
    render(<Drawer onReject={onReject} />)
    fireEvent.click(screen.getByRole('button', { name: 'Recusar viatura' }))
    await flush()
    pastOpenGuard()
    const dialog = screen.getByText('Recusar a viatura LD-12-34-AB?').closest('[role=dialog]') as HTMLElement
    const submit = within(dialog).getAllByRole('button', { name: 'Recusar viatura' }).at(-1) as HTMLButtonElement
    expect(submit.disabled).toBe(true)

    const textarea = within(dialog).getByLabelText('Motivo da recusa') as HTMLTextAreaElement
    fireEvent.change(textarea, { target: { value: 'x'.repeat(REJECTION_REASON_MIN_LENGTH - 1) } })
    expect(submit.disabled).toBe(true)

    fireEvent.change(textarea, { target: { value: '' } })
    fireEvent.click(within(dialog).getByText('Foto desfocada ou ilegível'))
    expect(textarea.value).toBe('Foto desfocada ou ilegível')
    expect(submit.disabled).toBe(false)

    fireEvent.click(submit)
    await flush()
    expect(onReject).toHaveBeenCalledWith('Foto desfocada ou ilegível')
  })

  it('shows no reject action when the decision has none', () => {
    render(<Drawer withReject={false} />)
    expect(screen.queryByRole('button', { name: 'Recusar viatura' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Validar viatura' })).toBeTruthy()
  })

  it('caps the rejection reason at the given maximum length', async () => {
    render(<Drawer reasonMaxLength={10} />)
    fireEvent.click(screen.getByRole('button', { name: 'Recusar viatura' }))
    await flush()
    pastOpenGuard()
    const dialog = screen.getByText('Recusar a viatura LD-12-34-AB?').closest('[role=dialog]') as HTMLElement
    const textarea = within(dialog).getByLabelText('Motivo da recusa') as HTMLTextAreaElement
    expect(textarea.maxLength).toBe(10)
  })
})
