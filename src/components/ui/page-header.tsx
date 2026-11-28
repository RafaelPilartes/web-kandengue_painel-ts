import type { ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Breadcrumbs } from '@/components/Breadcrumbs'
import { routsNameMain } from '@/constants/routsName'

type Crumb = { label: string; to?: string }

const HOME_LABEL = 'Início'

/** The first crumb is always the home page, whether or not the caller wrote it. */
function withHome(crumbs: Crumb[]): Crumb[] {
  return crumbs[0]?.label === HOME_LABEL
    ? crumbs
    : [{ label: HOME_LABEL, to: routsNameMain.home }, ...crumbs]
}

/** Title block of a page: what it is, where it sits, and its main actions. */
export function PageHeader({
  title,
  description,
  breadcrumbs,
  backTo,
  backLabel,
  status,
  meta,
  actions
}: {
  title: string
  /** One sentence: what this page is for. */
  description?: string
  breadcrumbs?: Crumb[]
  /** Detail pages: link back to the list. */
  backTo?: string
  /** Name of the list the link goes back to, e.g. "Motoristas". */
  backLabel?: string
  /** A status badge shown next to the title. */
  status?: ReactNode
  /** A small line under the title: "Membro desde 12/03/2025 · 923 corridas". */
  meta?: ReactNode
  /** The primary action goes last. */
  actions?: ReactNode
}) {
  return (
    <header className="flex w-full flex-col gap-4 rounded-md bg-light p-6 dark:bg-dark">
      {breadcrumbs && <Breadcrumbs items={withHome(breadcrumbs)} />}
      {backTo && (
        <Link
          to={backTo}
          className="inline-flex w-fit items-center gap-1.5 rounded text-sm font-medium text-primary-300 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200 dark:text-primary-100"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          {backLabel ?? 'Voltar'}
        </Link>
      )}
      <div className="flex flex-row flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-dark [text-wrap:balance] dark:text-light">
              {title}
            </h1>
            {status}
          </div>
          {meta && (
            <div className="text-xs text-gray-500 dark:text-gray-400">
              {meta}
            </div>
          )}
          {description && (
            <p className="max-w-[70ch] text-sm text-gray-600 dark:text-gray-300">
              {description}
            </p>
          )}
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        )}
      </div>
    </header>
  )
}
