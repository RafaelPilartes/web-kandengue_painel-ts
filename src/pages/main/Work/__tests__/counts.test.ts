import { describe, expect, it } from 'vitest'
import type { WorkTask } from '@/modules/Api/rest/work.dao'
import { countsFromTasks, summaryFromTasks } from '../fallback'
import { mineTotals } from '../myWork'

const t = (
  id: string,
  status: WorkTask['status'],
  due: string | null,
  assignee_ids: string[] = []
) => ({ id, status, due_date: due, assignee_ids }) as WorkTask

const now = new Date('2026-11-28T12:00:00Z')

describe('mineTotals', () => {
  const c = (todo: number, done: number, overdue: number) => ({
    by_status: { todo, in_progress: 0, review: 0, done },
    overdue,
    total: todo + done
  })
  it('is assigned + created - both, ignoring done', () => {
    expect(mineTotals(c(3, 5, 2), c(4, 1, 1), c(1, 1, 1))).toEqual({
      open: 6,
      overdue: 2
    })
  })
})

describe('fallbacks over loaded tasks (old API)', () => {
  const tasks = [
    t('a', 'todo', '2026-11-01T00:00:00Z', ['x']),
    t('b', 'done', '2026-11-01T00:00:00Z', ['x']),
    t('c', 'review', null, ['y'])
  ]
  it('counts per status and overdue, done never overdue', () => {
    expect(countsFromTasks(tasks, now)).toEqual({
      by_status: { todo: 1, in_progress: 0, review: 1, done: 1 },
      overdue: 1,
      total: 3
    })
  })
  it('builds the same shape as the project summary endpoint', () => {
    const s = summaryFromTasks('p1', tasks, now)
    expect(s.task_count).toBe(3)
    expect(s.progress).toBeCloseTo(1 / 3)
    expect(s.by_assignee.find(a => a.admin_id === 'x')).toMatchObject({
      open: 1,
      overdue: 1
    })
  })
})
