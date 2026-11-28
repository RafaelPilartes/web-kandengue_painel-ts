import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'

import { AppModal } from '@/components/modal/AppModal'
import { Button } from '@/components/ui/button'
import { TextAreaField } from '@/components/ui/field'

export interface ConfirmReasonOptions {
  /** "Motivo da recusa" */
  label: string
  /** What happens to the text, e.g. "É isto que o motorista vê na app." */
  hint?: string
  placeholder?: string
  /** Minimum length of the trimmed text; defaults to 1 (non-empty). */
  minLength?: number
}

export interface ConfirmOptions {
  /** A question with the object: "Aprovar 5 000 Kz para Ana Silva?" */
  title: string
  /** The consequence, one or two sentences. */
  description?: string
  /** A verb: "Aprovar carregamento", never "Confirmar" or "OK". */
  confirmLabel: string
  /** Defaults to "Cancelar". */
  cancelLabel?: string
  tone?: 'primary' | 'danger'
  /** Renders a required textarea; the hook then resolves `{ reason }`. */
  reason?: ConfirmReasonOptions
  /** Rendered between the description and the buttons (diff, preview...). */
  children?: ReactNode
  size?: 'sm' | 'md' | 'lg'
}

export type ConfirmResult = false | true | { reason: string }

interface ConfirmModalProps extends ConfirmOptions {
  isOpen: boolean
  onResolve: (result: ConfirmResult) => void
}

/**
 * The panel's one confirmation dialog, built on `AppModal` (centered) so the
 * scroll lock, the focus trap and the stacking over another modal are the
 * shell's, not a second portal's.
 */
export function ConfirmModal({
  isOpen,
  onResolve,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancelar',
  tone = 'primary',
  reason,
  children,
  size = 'sm'
}: ConfirmModalProps) {
  const [text, setText] = useState('')
  const isDanger = tone === 'danger'

  const minLength = reason ? (reason.minLength ?? 1) : 0
  const trimmed = text.trim()
  const reasonTooShort = !!reason && trimmed.length < minLength
  // Only show the error once the admin has typed something, so the hint
  // stays calm on first open.
  const showReasonError = reasonTooShort && text.length > 0

  const cancel = () => onResolve(false)
  const confirm = () => {
    if (reasonTooShort) return
    onResolve(reason ? { reason: trimmed } : true)
  }

  // Focus: the safe choice for a destructive action, the main one otherwise.
  // Deferred a tick because react-modal moves focus to its content on open.
  // The confirm dialog is always the top-most one, hence `.at(-1)`.
  useEffect(() => {
    if (!isOpen) return
    const id = window.setTimeout(() => {
      const pick = (attr: string) =>
        Array.from(document.querySelectorAll<HTMLElement>(`[${attr}]`)).at(-1)
      const target = reason
        ? Array.from(document.querySelectorAll<HTMLElement>('textarea')).at(-1)
        : pick(isDanger ? 'data-confirm-cancel' : 'data-confirm-ok')
      target?.focus()
    }, 0)
    return () => window.clearTimeout(id)
  }, [isOpen, isDanger, reason])

  // Enter confirms, except where it already means something: a button
  // (activates itself) and a textarea (new line).
  const confirmRef = useRef(confirm)
  confirmRef.current = confirm
  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Enter') return
      const tag = (event.target as HTMLElement | null)?.tagName
      if (tag === 'TEXTAREA' || tag === 'BUTTON') return
      event.preventDefault()
      confirmRef.current()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [isOpen])

  return (
    <AppModal
      isOpen={isOpen}
      onClose={cancel}
      title={title}
      description={description}
      variant="center"
      size={size}
      footer={
        <>
          <Button variant="secondary" onClick={cancel} data-confirm-cancel>
            {cancelLabel}
          </Button>
          <Button
            variant={isDanger ? 'danger' : 'primary'}
            onClick={confirm}
            disabled={reasonTooShort}
            data-confirm-ok
            className={
              isDanger
                ? 'border-transparent bg-red-600 text-white hover:bg-red-700 dark:text-white dark:hover:bg-red-700'
                : undefined
            }
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      {(reason || children) && (
        <div className="flex flex-col gap-4">
          {children}
          {reason && (
            <TextAreaField
              label={reason.label}
              placeholder={reason.placeholder}
              value={text}
              onChange={event => setText(event.target.value)}
              hint={reason.hint}
              error={
                showReasonError
                  ? minLength <= 1
                    ? 'Indique o motivo.'
                    : `Escreva pelo menos ${minLength} caracteres.`
                  : undefined
              }
            />
          )}
        </div>
      )}
    </AppModal>
  )
}

export default ConfirmModal
