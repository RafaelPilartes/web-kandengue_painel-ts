import { Copy } from 'lucide-react'
import { showToast } from '@/utils/toasts'

/**
 * A discreet "copy the id" control for records that have no page of their own
 * (a ride in a promotion usage): the id is never the text on screen.
 */
export function CopyIdButton({
  value,
  label
}: {
  value?: string | null
  /** What is copied, e.g. "ID da corrida". */
  label: string
}) {
  if (!value) return <span className="text-gray-400">—</span>
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value)
          showToast('success', `${label} copiado.`)
        } catch {
          showToast('error', `Não foi possível copiar o ${label}.`)
        }
      }}
      className="inline-flex items-center gap-1.5 rounded text-xs text-gray-500 hover:text-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200 dark:text-gray-400 dark:hover:text-gray-100"
    >
      <Copy size={14} aria-hidden="true" />
      Copiar ID
    </button>
  )
}
