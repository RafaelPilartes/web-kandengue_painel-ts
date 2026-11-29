// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const downloadSheet = vi.fn().mockResolvedValue(undefined)
const showToast = vi.fn()

vi.mock('@/utils/exportWorkbook', () => ({ downloadSheet }))
vi.mock('@/utils/toasts', () => ({ showToast }))

let ExportListButton: typeof import('../ExportListButton').ExportListButton

beforeAll(async () => {
  const root = document.createElement('div')
  root.id = 'root'
  document.body.appendChild(root)
  ExportListButton = (await import('../ExportListButton')).ExportListButton
})

beforeEach(() => {
  downloadSheet.mockClear()
  showToast.mockClear()
})
afterEach(cleanup)

type Row = { id: string }
const toRows = (items: Row[]) => items.map(i => ({ Id: i.id }))

describe('ExportListButton', () => {
  it('shows the row count, then pages the filtered query to the end', async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({
        data: [{ id: 'a' }, { id: 'b' }],
        pagination: { hasMore: true, cursor: 'b' }
      })
      .mockResolvedValueOnce({
        data: [{ id: 'c' }],
        pagination: { hasMore: false, cursor: null }
      })

    render(
      <ExportListButton
        count={3}
        fetchPage={fetchPage}
        toRows={toRows}
        filename="things"
        title="Coisas"
      />
    )

    expect(downloadSheet).not.toHaveBeenCalled()
    fireEvent.click(screen.getByText('Exportar .xlsx'))
    expect(await screen.findByText(/Vão ser exportadas/)).toBeTruthy()
    expect(screen.getByText(/3 linhas/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Exportar' }))
    await waitFor(() => expect(downloadSheet).toHaveBeenCalledTimes(1))

    expect(fetchPage).toHaveBeenNthCalledWith(1, undefined, 200)
    expect(fetchPage).toHaveBeenNthCalledWith(2, 'b', 200)
    expect(downloadSheet.mock.calls[0][0].rows).toEqual([
      { Id: 'a' },
      { Id: 'b' },
      { Id: 'c' }
    ])
  })

  it('exports only the search results while a search is active', async () => {
    const fetchPage = vi.fn()
    render(
      <ExportListButton
        count={500}
        fetchPage={fetchPage}
        toRows={toRows}
        filename="things"
        title="Coisas"
        searchRows={[{ id: 'x' }]}
      />
    )

    fireEvent.click(screen.getByText('Exportar .xlsx'))
    expect(await screen.findByText(/só os resultados da pesquisa/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Exportar' }))
    await waitFor(() => expect(downloadSheet).toHaveBeenCalledTimes(1))
    expect(fetchPage).not.toHaveBeenCalled()
    expect(downloadSheet.mock.calls[0][0].rows).toEqual([{ Id: 'x' }])
  })

  it('says so, with no file, when the cursor row vanished mid-export', async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({
        data: [{ id: 'a' }],
        pagination: { hasMore: true, cursor: 'a' }
      })
      .mockRejectedValueOnce(Object.assign(new Error('gone'), { code: 'not-found' }))
    render(
      <ExportListButton count={2} fetchPage={fetchPage} toRows={toRows} filename="t" title="Coisas" />
    )
    fireEvent.click(screen.getByText('Exportar .xlsx'))
    fireEvent.click(await screen.findByRole('button', { name: 'Exportar' }))
    await waitFor(() => expect(showToast).toHaveBeenCalled())
    expect(downloadSheet).not.toHaveBeenCalled()
    expect(showToast).toHaveBeenCalledWith(
      'error',
      'A exportação parou: a lista mudou durante a exportação — tente de novo.'
    )
  })

  it('shows the count error with a retry instead of a silently dead button', async () => {
    const retry = vi.fn()
    render(
      <ExportListButton
        count={undefined}
        countError
        onRetryCount={retry}
        fetchPage={vi.fn()}
        toRows={toRows}
        filename="t"
        title="Coisas"
      />
    )
    fireEvent.click(screen.getByText('Exportar .xlsx'))
    expect(await screen.findByText(/Não foi possível contar/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(retry).toHaveBeenCalledTimes(1)
  })

  it('says there is nothing to export when the count is 0', async () => {
    render(
      <ExportListButton count={0} fetchPage={vi.fn()} toRows={toRows} filename="t" title="Coisas" />
    )
    fireEvent.click(screen.getByText('Exportar .xlsx'))
    expect(await screen.findByText('Sem linhas para exportar.')).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Exportar' }) as HTMLButtonElement).disabled).toBe(true)
  })
})
