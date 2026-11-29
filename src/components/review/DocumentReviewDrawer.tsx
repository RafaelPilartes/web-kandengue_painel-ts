import { useState } from 'react'
import type { ReactNode } from 'react'

import { ReviewDrawer } from './ReviewDrawer'
import { Button } from '@/components/ui/button'
import { TextField } from '@/components/ui/field'
import { StatusBadge } from '@/components/ui/status-badge'
import { DOCUMENT_REJECTION_PRESETS } from '@/constants/reviewReasons'
import { useConfirm } from '@/hooks/useConfirm'
import { formatDateTimeFromFirestore } from '@/utils/date'
import { getDocumentTypeLabel } from '@/utils/gettersLabels'
import { endOfDayInLuanda, isExpired, validityLabel } from '@/helpers/documentValidity'
import type { DocumentWithValidity } from '@/helpers/documentValidity'
import type { DocumentInterface } from '@/interfaces/IDocument'
import { showToast } from '@/utils/toasts'

const EXPIRY_HINT =
  'Guarda-se o fim desse dia, na hora de Luanda: a apólice cobre o dia inteiro. Deixe vazio se o documento não caduca.'

/** A label/value list, same look as the other review drawers. */
function Facts({ items }: { items: [label: string, value: ReactNode][] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="mb-0.5 text-sm text-gray-500 dark:text-gray-400">{label}</dt>
          <dd className="break-words text-dark dark:text-light">{value ?? '—'}</dd>
        </div>
      ))}
    </dl>
  )
}

/**
 * Detail of one document under review. A pending document is approved or
 * refused; an approved one that expired is renewed with a new expiry.
 *
 * The decision rules live here so every screen that reviews documents shares
 * them: the expiry is the end of the chosen day in Luanda, a date that does not
 * exist is refused, a renewal needs a date, and a rejection needs a reason of
 * at least `REJECTION_REASON_MIN_LENGTH` characters (the decision bar's).
 * The screen's own handlers do the write.
 */
export function DocumentReviewDrawer({
  document,
  siblings,
  ownerName,
  canDecide,
  isPending,
  onClose,
  onApprove,
  onReject
}: {
  document: DocumentInterface
  /** The other side of an ID card, shown together with this one. */
  siblings: DocumentInterface[]
  /** Whose document it is, for the confirmations: "Ana Silva". */
  ownerName: string
  canDecide: boolean
  isPending: boolean
  onClose: () => void
  /** `expiresAt` is the end of the chosen day in Luanda, or null when no date was given. */
  onApprove: (expiresAt: Date | null) => Promise<void>
  onReject: (reason: string) => Promise<void>
}) {
  const confirm = useConfirm()
  const [expiry, setExpiry] = useState('')
  const typeLabel = getDocumentTypeLabel(document.type)
  const validity = validityLabel(document as DocumentWithValidity)
  const submitted = formatDateTimeFromFirestore(document.created_at as never)
  const canRenew =
    document.status === 'approved' && isExpired(document as DocumentWithValidity)
  const isPendingReview = document.status === 'pending'

  /** The expiry from the date field; undefined when it is not a calendar date. */
  function parsedExpiry(): Date | null | undefined {
    if (!expiry) return null
    const parsed = endOfDayInLuanda(expiry)
    if (!parsed) {
      showToast('error', 'Essa data não existe no calendário.')
      return undefined
    }
    return parsed
  }

  async function approve() {
    const expiresAt = parsedExpiry()
    if (expiresAt === undefined) return
    // A renewal with no date renews nothing: the API answers "unchanged".
    if (canRenew && !expiresAt) {
      showToast('error', 'Escolha a nova validade: sem data, a renovação não muda nada.')
      return
    }
    await onApprove(expiresAt)
  }

  async function renew() {
    // Validate the date first: confirming a renewal that cannot happen only
    // leads to an error toast.
    const expiresAt = parsedExpiry()
    if (!expiresAt) {
      if (expiresAt === null) {
        showToast('error', 'Escolha a nova validade: sem data, a renovação não muda nada.')
      }
      return
    }
    const ok = await confirm({
      title: `Renovar a validade de ${typeLabel} de ${ownerName}?`,
      description: `Nova validade: ${new Intl.DateTimeFormat('pt-AO', {
        dateStyle: 'long',
        timeZone: 'Africa/Luanda'
      }).format(expiresAt)}.`,
      confirmLabel: 'Renovar validade'
    })
    if (ok) await approve()
  }

  return (
    <ReviewDrawer
      isOpen
      onClose={onClose}
      title={typeLabel}
      status={<StatusBadge domain="document" value={document.status} />}
      media={[document, ...siblings].map(doc => ({
        url: doc.url,
        label: getDocumentTypeLabel(doc.type)
      }))}
      mediaSize="lg"
      previousRejection={
        document.status === 'rejected' && document.feedback
          ? { reason: document.feedback }
          : undefined
      }
      decision={
        canDecide && isPendingReview
          ? {
              approveLabel: 'Aprovar documento',
              rejectLabel: 'Recusar documento',
              approveConfirm: {
                title: `Aprovar ${typeLabel} de ${ownerName}?`,
                description: expiry
                  ? 'O documento fica aprovado com a validade indicada.'
                  : 'O documento fica aprovado e não caduca.'
              },
              rejectConfirm: {
                title: `Recusar ${typeLabel} de ${ownerName}?`,
                description: 'O motivo fica visível ao motorista na app.'
              },
              approveDisabled: !!expiry && !endOfDayInLuanda(expiry),
              approveExtra: (
                <TextField
                  label="Validade (opcional)"
                  type="date"
                  value={expiry}
                  onChange={e => setExpiry(e.target.value)}
                  hint={EXPIRY_HINT}
                />
              ),
              reasonHint: 'É isto que o motorista lê na app.',
              presets: DOCUMENT_REJECTION_PRESETS,
              // The API refuses a rejection reason above 500 characters.
              reasonMaxLength: 500,
              onApprove: approve,
              onReject,
              isPending
            }
          : undefined
      }
    >
      <Facts
        items={[
          ['Tipo', typeLabel],
          [
            'Validade',
            <span className={validity.expired ? 'font-medium text-red-600 dark:text-red-400' : undefined}>
              {validity.text}
            </span>
          ],
          ['Submetido em', `${submitted.date} às ${submitted.time}`]
        ]}
      />
      {canDecide && canRenew && (
        <div className="flex flex-col gap-3">
          <TextField
            label="Nova validade"
            type="date"
            value={expiry}
            onChange={e => setExpiry(e.target.value)}
            hint={EXPIRY_HINT}
          />
          <div>
            <Button
              loading={isPending}
              onClick={renew}
              disabled={!expiry || !endOfDayInLuanda(expiry)}
            >
              Renovar validade
            </Button>
          </div>
        </div>
      )}
    </ReviewDrawer>
  )
}
