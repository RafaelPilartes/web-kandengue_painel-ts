import type { ReactNode } from 'react'

import { AppModal } from '@/components/modal/AppModal'
import { MediaGallery } from './MediaGallery'
import type { MediaItem } from './MediaGallery'
import { ReviewDecisionBar } from './ReviewDecisionBar'
import type { ReviewDecision } from './ReviewDecisionBar'

/**
 * The detail of a review item, with the decision in the footer. It writes
 * nothing: `decision.onApprove` / `onReject` are the screen's own handlers
 * (and must handle their own errors and toasts).
 */
export function ReviewDrawer({
  isOpen,
  onClose,
  title,
  status,
  media,
  mediaSize,
  children,
  previousRejection,
  decision
}: {
  isOpen: boolean
  onClose: () => void
  /** "Viatura LD-12-34-AB" */
  title: string
  status: ReactNode
  /** The gallery comes first: it is what the decision is about. */
  media?: MediaItem[]
  mediaSize?: 'md' | 'lg'
  /** The data, as definition lists / sections; each screen passes its own. */
  children: ReactNode
  /** A previous rejection, shown above the data in red. */
  previousRejection?: { reason: string; at?: string; by?: ReactNode }
  /** Absent = read-only (already decided, or no permission). */
  decision?: ReviewDecision
}) {
  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      variant="drawer"
      size="lg"
      footer={decision ? <ReviewDecisionBar decision={decision} /> : undefined}
    >
      <div className="flex flex-col gap-6">
        <div>{status}</div>

        {media && <MediaGallery items={media} size={mediaSize} />}

        {previousRejection && (
          <section
            aria-label="Recusa anterior"
            className="rounded-lg border border-primary-200/40 bg-primary-50 p-4 text-sm text-primary-300 dark:bg-primary-900/30 dark:text-primary-100"
          >
            <p className="font-semibold">Recusada anteriormente</p>
            <p className="mt-1 whitespace-pre-line">{previousRejection.reason}</p>
            {(previousRejection.at || previousRejection.by) && (
              <p className="mt-2 text-xs opacity-80">
                {previousRejection.at}
                {previousRejection.at && previousRejection.by && ' · '}
                {previousRejection.by}
              </p>
            )}
          </section>
        )}

        {children}

        {decision?.approveExtra}
      </div>
    </AppModal>
  )
}
