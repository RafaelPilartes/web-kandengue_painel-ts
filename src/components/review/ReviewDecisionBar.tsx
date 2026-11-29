import type { ReactNode } from 'react'

import type { ConfirmOptions } from '@/components/modal/ConfirmModal'
import { Button } from '@/components/ui/button'
import { REJECTION_REASON_MIN_LENGTH } from '@/constants/reviewReasons'
import { useConfirm } from '@/hooks/useConfirm'

export interface ReviewDecision {
  /** "Validar viatura", "Aprovar carregamento" */
  approveLabel: string
  /** "Recusar viatura". Absent (with `rejectConfirm` and `onReject`) = no reject action, e.g. already rejected. */
  rejectLabel?: string
  /** The confirm shown before approving (title/description with the object). */
  approveConfirm: Pick<ConfirmOptions, 'title' | 'description' | 'children'>
  /** Extra fields for approving (e.g. the document's expiry date), rendered above the footer. */
  approveExtra?: ReactNode
  approveDisabled?: boolean
  rejectConfirm?: Pick<ConfirmOptions, 'title' | 'description'>
  /** Who reads the reason: "É isto que o motorista lê na app." */
  reasonHint: string
  presets: readonly string[]
  /** Upper bound of the rejection reason, when the API fixes one. */
  reasonMaxLength?: number
  /** The screen's own handlers: they do the write and show the toasts. */
  onApprove: () => Promise<void>
  onReject?: (reason: string) => Promise<void>
  isPending: boolean
}

/**
 * Footer of a review: Recusar (left, danger) and Validar/Aprovar (primary).
 * Approving asks for confirmation; rejecting asks for a reason (minimum
 * `REJECTION_REASON_MIN_LENGTH`) with the frequent reasons as chips.
 */
export function ReviewDecisionBar({ decision }: { decision: ReviewDecision }) {
  const confirm = useConfirm()

  async function approve() {
    const ok = await confirm({
      ...decision.approveConfirm,
      confirmLabel: decision.approveLabel
    })
    if (ok) await decision.onApprove()
  }

  async function reject() {
    const { rejectConfirm, rejectLabel, onReject } = decision
    if (!rejectConfirm || !rejectLabel || !onReject) return
    const result = await confirm({
      ...rejectConfirm,
      tone: 'danger',
      confirmLabel: rejectLabel,
      reason: {
        label: 'Motivo da recusa',
        hint: decision.reasonHint,
        minLength: REJECTION_REASON_MIN_LENGTH,
        maxLength: decision.reasonMaxLength,
        presets: decision.presets
      }
    })
    if (typeof result === 'object') await onReject(result.reason)
  }

  return (
    <>
      {decision.rejectLabel && decision.rejectConfirm && decision.onReject && (
        <Button
          variant="danger"
          className="mr-auto"
          onClick={reject}
          disabled={decision.isPending}
        >
          {decision.rejectLabel}
        </Button>
      )}
      <Button
        onClick={approve}
        loading={decision.isPending}
        disabled={decision.approveDisabled}
      >
        {decision.approveLabel}
      </Button>
    </>
  )
}
