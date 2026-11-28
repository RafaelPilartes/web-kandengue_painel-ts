import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState
} from 'react'
import type { ReactNode } from 'react'

import { ConfirmModal } from '@/components/modal/ConfirmModal'
import type {
  ConfirmOptions,
  ConfirmResult
} from '@/components/modal/ConfirmModal'

export type { ConfirmOptions, ConfirmResult }

type Confirm = (options: ConfirmOptions) => Promise<ConfirmResult>

const ConfirmContext = createContext<Confirm | null>(null)

interface Pending {
  options: ConfirmOptions
  resolve: (result: ConfirmResult) => void
}

/** Mount once near the app root; `useConfirm()` then works anywhere below. */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null)
  const pendingRef = useRef<Pending | null>(null)
  const returnFocusTo = useRef<HTMLElement | null>(null)

  const confirm = useCallback<Confirm>(options => {
    // A second request while one is open cancels the first.
    pendingRef.current?.resolve(false)
    returnFocusTo.current = document.activeElement as HTMLElement | null
    return new Promise<ConfirmResult>(resolve => {
      const next = { options, resolve }
      pendingRef.current = next
      setPending(next)
    })
  }, [])

  const settle = (result: ConfirmResult) => {
    const current = pendingRef.current
    if (!current) return
    pendingRef.current = null
    setPending(null)
    current.resolve(result)
    // Give focus back to what had it before the dialog opened.
    const target = returnFocusTo.current
    returnFocusTo.current = null
    window.setTimeout(() => target?.focus?.(), 0)
  }

  // An unmounting provider must not leave a promise hanging.
  useEffect(
    () => () => {
      pendingRef.current?.resolve(false)
    },
    []
  )

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {pending && (
        <ConfirmModal isOpen {...pending.options} onResolve={settle} />
      )}
    </ConfirmContext.Provider>
  )
}

/**
 * Resolves `false` on cancel/Esc/backdrop, `true` on confirm, or
 * `{ reason }` when the options ask for one.
 */
export function useConfirm(): Confirm {
  const confirm = useContext(ConfirmContext)
  if (!confirm) throw new Error('useConfirm needs a <ConfirmProvider>')
  return confirm
}
