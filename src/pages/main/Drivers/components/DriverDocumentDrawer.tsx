import { useState } from 'react'

import { ReviewDrawer } from '@/components/review/ReviewDrawer'
import { Button } from '@/components/ui/button'
import { TextField } from '@/components/ui/field'
import { StatusBadge } from '@/components/ui/status-badge'
import { DOCUMENT_REJECTION_PRESETS } from '@/constants/reviewReasons'
import { useConfirm } from '@/hooks/useConfirm'
import { formatDateTimeFromFirestore } from '@/utils/date'
import { getDocumentTypeLabel } from '@/utils/gettersLabels'
import { isExpired, validityLabel } from '@/helpers/documentValidity'
import type { DocumentWithValidity } from '@/helpers/documentValidity'
import type { DocumentInterface } from '@/interfaces/IDocument'
import { Facts } from './Facts'

const EXPIRY_HINT =
  'Guarda-se o fim desse dia, na hora de Luanda: a apólice cobre o dia inteiro. Deixe vazio se o documento não caduca.'

/**
 * Detail of one document of a driver. A pending document is validated or
 * refused; an approved one that expired is renewed with a new expiry.
 */
export function DriverDocumentDrawer({
  document,
  siblings,
  driverName,
  canDecide,
  isPending,
  onClose,
  onApprove,
  onReject
}: {
  document: DocumentInterface
  /** The other side of an ID card, shown together with this one. */
  siblings: DocumentInterface[]
  driverName: string
  canDecide: boolean
  isPending: boolean
  onClose: () => void
  /** `expiry` is the raw `YYYY-MM-DD` of the date field ('' when empty). */
  onApprove: (expiry: string) => Promise<void>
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

  async function renew() {
    const ok = await confirm({
      title: `Renovar a validade de ${typeLabel} de ${driverName}?`,
      description: 'Indique a nova validade: sem data, a renovação não muda nada.',
      confirmLabel: 'Renovar validade'
    })
    if (ok) await onApprove(expiry)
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
                title: `Aprovar ${typeLabel} de ${driverName}?`,
                description: expiry
                  ? 'O documento fica aprovado com a validade indicada.'
                  : 'O documento fica aprovado e não caduca.'
              },
              rejectConfirm: {
                title: `Recusar ${typeLabel} de ${driverName}?`,
                description: 'O motivo fica visível ao motorista na app.'
              },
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
              onApprove: () => onApprove(expiry),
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
            <Button loading={isPending} onClick={renew}>
              Renovar validade
            </Button>
          </div>
        </div>
      )}
    </ReviewDrawer>
  )
}
