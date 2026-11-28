// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { WorkTask } from '@/modules/Api/rest/work.dao'

vi.mock('../../shared', () => ({
  PRIORITY_TONE: {
    low: 'neutral',
    medium: 'info',
    high: 'warning',
    urgent: 'danger'
  },
  formatDay: () => '',
  isOverdue: () => false,
  stepProgress: () => ({ done: 0, total: 0 }),
  useWorkContext: () => ({
    workScope: 'own',
    departmentName: (id: string) => id,
    peopleNames: (ids: string[]) => ids
  })
}))

const { TaskBoard } = await import('../TaskBoard')

afterEach(cleanup)

const card = (id: string, status: WorkTask['status']) =>
  ({
    id,
    title: `Task ${id}`,
    status,
    position: 0,
    priority: 'low',
    due_date: null,
    assignee_ids: [],
    checklist: [],
    department_id: 'ops'
  }) as unknown as WorkTask

const column = (tasks: WorkTask[], hasMore: boolean, loadMore = vi.fn()) => ({
  tasks,
  isLoading: false,
  isError: false,
  hasMore,
  loadingMore: false,
  loadMore
})

describe('TaskBoard (one page per column)', () => {
  it('shows server totals in the headers and "Carregar mais" only on columns with more', () => {
    const loadTodo = vi.fn()
    render(
      <TaskBoard
        columns={{
          todo: column([card('a', 'todo')], true, loadTodo),
          in_progress: column([], false),
          review: column([], false),
          done: column([card('d', 'done')], false)
        }}
        counts={{
          by_status: { todo: 120, in_progress: 0, review: 0, done: 1 },
          overdue: 0,
          total: 121
        }}
        onOpen={() => {}}
        onMove={() => {}}
      />
    )
    // 120 is the server's total, not the one card loaded.
    expect(screen.getByText('120')).toBeTruthy()
    const buttons = screen.getAllByRole('button', { name: 'Carregar mais' })
    expect(buttons).toHaveLength(1)
    fireEvent.click(buttons[0])
    expect(loadTodo).toHaveBeenCalledTimes(1)
  })

  it('falls back to the loaded cards when the API has no counts (null)', () => {
    render(
      <TaskBoard
        columns={{
          todo: column([card('a', 'todo'), card('b', 'todo')], false),
          in_progress: column([], false),
          review: column([], false),
          done: column([], false)
        }}
        counts={null}
        onOpen={() => {}}
        onMove={() => {}}
      />
    )
    expect(screen.getByText('2')).toBeTruthy()
  })
})
