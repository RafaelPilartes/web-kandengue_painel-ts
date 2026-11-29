import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'

import { AppModal } from '@/components/modal/AppModal'
import { Button } from '@/components/ui/button'
import { TextAreaField } from '@/components/ui/field'
import { cn } from '@/lib/tailwind-merge'

export interface ConfirmReasonOptions {
  /** "Motivo da recusa" */
  label: string
  /** What happens to the text, e.g. "É isto que o motorista vê na app." */
  hint?: string
  placeholder?: string
  /** Minimum length of the trimmed text; defaults to 1 (non-empty). */
  minLength?: number
  /** Pre-filled text, e.g. a note already written. */
  defaultValue?: string
  /** Hard limit on the text, e.g. the API's 300 characters. */
  maxLength?: number
  /**
   * Frequent reasons, shown as chips above the textarea. A click fills the
   * textarea (or appends to what the admin already wrote); it stays editable
   * and `minLength` still applies.
   */
  presets?: readonly string[]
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

/** Clicks on OK this soon after opening are ignored. */
const OPEN_GUARD_MS = 300

export type ConfirmResult = false | true | { reason: string }

interface ConfirmModalProps extends ConfirmOptions {
  isOpen: boolean
  /** Saving: disables the confirm button and ignores Enter / extra clicks. */
  busy?: boolean
  /** Shown above the buttons; the modal stays open so the admin can retry. */
  error?: string
  onResolve: (result: ConfirmResult) => void
}

/**
 * The panel's one confirmation dialog, built on `AppModal` (centered) so the
 * scroll lock, the focus trap and the stacking over another modal are the
 * shell's, not a second portal's.
 */
export function ConfirmModal({
  isOpen,
  busy = false,
  error,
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
  const [text, setText] = useState(reason?.defaultValue ?? '')
  const isDanger = tone === 'danger'

  const minLength = reason ? (reason.minLength ?? 1) : 0
  const trimmed = text.trim()
  const reasonTooShort = !!reason && trimmed.length < minLength
  // Only show the error once the admin has typed something, so the hint
  // stays calm on first open.
  const showReasonError = reasonTooShort && text.length > 0

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const presets = reason?.presets
  const pickPreset = (preset: string) => {
    // Empty, or still just another preset: replace. Otherwise the admin has
    // written something of their own, so the preset is added after it.
    const replace = !trimmed || !!presets?.includes(trimmed)
    const next = replace ? preset : `${trimmed}. ${preset}`
    setText(reason?.maxLength ? next.slice(0, reason.maxLength) : next)
    textareaRef.current?.focus()
  }

  const openedAt = useRef(performance.now())
  const cancel = () => onResolve(false)
  const confirm = () => {
    if (reasonTooShort || busy) return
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
      if (event.key !== 'Enter' || event.repeat || event.isComposing) return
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
      hideBody={!reason && !children}
      size={size}
      footer={
        <>
          {error && (
            <p
              role="alert"
              className="basis-full text-sm text-primary-300 dark:text-primary-100"
            >
              {error}
            </p>
          )}
          <Button variant="secondary" onClick={cancel} data-confirm-cancel>
            {cancelLabel}
          </Button>
          <Button
            variant={isDanger ? 'dangerSolid' : 'primary'}
            onClick={() => {
              // A held-down Enter can "click" OK on every repeat right after opening.
              if (performance.now() - openedAt.current < OPEN_GUARD_MS) return
              confirm()
            }}
            loading={busy}
            disabled={reasonTooShort || busy}
            data-confirm-ok
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      {(reason || children) && (
        <div className="flex flex-col gap-4">
          {children}
          {reason && presets && presets.length > 0 && (
            <div
              role="group"
              aria-label="Motivos frequentes"
              className="flex flex-wrap gap-2"
            >
              {presets.map(preset => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => pickPreset(preset)}
                  aria-pressed={trimmed === preset}
                  className={cn(
                    'rounded-full border px-3 py-1 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200',
                    trimmed === preset
                      ? 'border-primary-200 bg-primary-50 text-primary-300 dark:bg-primary-900/40 dark:text-primary-100'
                      : 'border-gray-300 text-gray-700 hover:bg-gray-100 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700'
                  )}
                >
                  {preset}
                </button>
              ))}
            </div>
          )}
          {reason && (
            <TextAreaField
              ref={textareaRef}
              label={reason.label}
              placeholder={reason.placeholder}
              value={text}
              onChange={event => setText(event.target.value)}
              hint={reason.hint}
              maxLength={reason.maxLength}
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
