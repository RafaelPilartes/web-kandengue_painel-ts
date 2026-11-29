import type { ComponentProps, ReactNode } from 'react'
import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader } from '@/components/ui/page-header'

/**
 * The frame of a detail page. When the record does not exist it shows the
 * header (so the admin can go back) and an error state, never a bare text.
 */
export function DetailPage({
  backTo,
  backLabel,
  error,
  notFound,
  notFoundTitle,
  loading,
  loadingLabel = 'A carregar…',
  children,
  ...header
}: Omit<ComponentProps<typeof PageHeader>, 'title'> & {
  title: string
  /** The read failed (not the same as missing); offers a retry. */
  error?: { onRetry: () => void }
  /** True once the read finished and there is no such record. */
  notFound?: boolean
  /** e.g. "Motorista não encontrado". */
  notFoundTitle: string
  loading?: boolean
  /** What the loading line says, e.g. "A carregar os dados do passageiro…". */
  loadingLabel?: string
  children: ReactNode
}) {
  if (error) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader
          title={header.title}
          backTo={backTo}
          backLabel={backLabel}
        />
        <div className="rounded-md bg-light dark:bg-dark">
          <EmptyState
            variant="error"
            title="Não foi possível carregar este registo."
            description="Verifique a ligação e tente de novo."
            onRetry={error.onRetry}
          />
        </div>
      </div>
    )
  }
  if (notFound) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader
          title={header.title}
          backTo={backTo}
          backLabel={backLabel}
        />
        <div className="rounded-md bg-light dark:bg-dark">
          <EmptyState
            variant="error"
            title={notFoundTitle}
            description="Pode ter sido removido, ou a ligação está incorrecta."
          />
        </div>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-4">
      <PageHeader {...header} backTo={backTo} backLabel={backLabel} />
      {loading ? (
        <p role="status" className="px-6 text-sm text-gray-500 dark:text-gray-400">
          {loadingLabel}
        </p>
      ) : (
        children
      )}
    </div>
  )
}
