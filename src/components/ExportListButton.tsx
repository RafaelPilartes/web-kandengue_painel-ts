import { useState } from 'react'
import { BsFiletypeXlsx } from 'react-icons/bs'

import { AppModal } from '@/components/modal/AppModal'
import { Button } from '@/components/ui/button'
import { downloadSheet } from '@/utils/exportWorkbook'
import {
  collectAllPages,
  EXPORT_PAGE_SIZE,
  EXPORT_ROW_CAP
} from '@/utils/rangeExport'
import { formatAmount } from '@/utils/number'
import { showToast } from '@/utils/toasts'

const num = (n: number) => formatAmount(n, { decimals: 0 })

interface Page<T> {
  data: T[]
  pagination?: { hasMore?: boolean; cursor?: string | null } | null
}

interface ExportListButtonProps<T> {
  /** Server count of the filtered list (the screen's own `count`). */
  count: number | undefined
  /** The SAME page query the list uses (same filters), with the page size given. */
  fetchPage: (after: string | undefined, limit: number) => Promise<Page<T>>
  toRows: (items: T[]) => Record<string, unknown>[]
  /** File name without extension, also the sheet name source. */
  filename: string
  title: string
  /**
   * Set while a search term is active: the rows of the search results. The
   * export then holds only these (the list query is not what the user sees).
   */
  searchRows?: T[] | null
  /** The count query failed: the modal says so and offers `onRetryCount`. */
  countError?: boolean
  onRetryCount?: () => void
}

/** The cursor row vanished mid-export (a delete): the list changed under the pager. */
const isCursorGone = (error: unknown) =>
  typeof error === 'object' &&
  error !== null &&
  (error as { code?: unknown }).code === 'not-found'

/**
 * "Exportar .xlsx" for a cursor list. The click shows how many rows will be
 * exported, then pages the same filtered query to the end (capped) and writes
 * the sheet — not just the rows that happen to be loaded on screen.
 */
export function ExportListButton<T>({
  count,
  fetchPage,
  toRows,
  filename,
  title,
  searchRows,
  countError = false,
  onRetryCount
}: ExportListButtonProps<T>) {
  const [open, setOpen] = useState(false)
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState(0)

  const searching = !!searchRows
  const total = searching ? searchRows.length : count
  const noRows = !searching && !countError && total === 0
  const over = !searching && total !== undefined && total > EXPORT_ROW_CAP

  const run = async () => {
    setRunning(true)
    setProgress(0)
    try {
      let rows: T[]
      let truncated = false
      if (searchRows) {
        rows = searchRows
      } else {
        const out = await collectAllPages<T>({
          fetchPage: after => fetchPage(after, EXPORT_PAGE_SIZE),
          onProgress: setProgress
        })
        rows = out.rows
        truncated = out.truncated
      }
      await downloadSheet({
        filename,
        sheetName: title,
        title,
        period: searching ? 'Resultados da pesquisa' : 'Lista filtrada',
        rows: toRows(rows)
      })
      showToast(
        truncated ? 'warning' : 'success',
        truncated
          ? `Exportadas as primeiras ${num(rows.length)} linhas. Use filtros para exportar o resto.`
          : `Exportadas ${num(rows.length)} linhas.`
      )
      setOpen(false)
    } catch (error) {
      // No partial file: the sheet is only written after every page was read.
      showToast(
        'error',
        isCursorGone(error)
          ? 'A exportação parou: a lista mudou durante a exportação — tente de novo.'
          : 'Não foi possível exportar. Tente outra vez.'
      )
    } finally {
      setRunning(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="py-2 px-4 rounded-lg border-[1px] border-gray-200 dark:border-gray-600 hover:bg-gray-300/20 dark:hover:bg-gray-500/20 active:bg-gray-200 flex flex-row items-center justify-center gap-4 transition-all duration-300"
      >
        <BsFiletypeXlsx />
        Exportar .xlsx
      </button>

      <AppModal
        isOpen={open}
        onClose={() => (running ? undefined : setOpen(false))}
        variant="center"
        size="sm"
        title={`Exportar ${title.toLowerCase()}`}
        footer={
          <>
            <Button variant="ghost" disabled={running} onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button loading={running} disabled={!total || (countError && !searching)} onClick={run}>
              Exportar
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-2 text-sm text-gray-700 dark:text-gray-200">
          {running ? (
            <p role="status">A exportar… {num(progress || total || 0)} linhas</p>
          ) : countError && !searching ? (
            <div role="alert" className="flex flex-col items-start gap-2">
              <p className="text-primary-300 dark:text-primary-100">
                Não foi possível contar as linhas da lista.
              </p>
              {onRetryCount && (
                <Button variant="secondary" size="sm" onClick={onRetryCount}>
                  Tentar de novo
                </Button>
              )}
            </div>
          ) : noRows ? (
            <p>Sem linhas para exportar.</p>
          ) : (
            <>
              <p>
                Vão ser exportadas{' '}
                {total === undefined
                  ? 'as linhas'
                  : `${num(Math.min(total, EXPORT_ROW_CAP))} linhas`}{' '}
                da lista, num ficheiro .xlsx.
              </p>
              {searching && (
                <p>
                  Há uma pesquisa activa: só os resultados da pesquisa são
                  exportados. Limpe a pesquisa para exportar a lista inteira.
                </p>
              )}
              {over && (
                <p className="text-primary-300 dark:text-primary-100">
                  A lista tem {num(total!)} linhas e o máximo por exportação é{' '}
                  {num(EXPORT_ROW_CAP)}. Use filtros para exportar o resto.
                </p>
              )}
            </>
          )}
        </div>
      </AppModal>
    </>
  )
}
