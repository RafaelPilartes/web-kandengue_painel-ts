import { describe, expect, it } from 'vitest'
import type { InfiniteData } from '@tanstack/react-query'
import type { ListResponseType } from '@/interfaces/IApiResponse'
import type { WorkTask } from '@/modules/Api/rest/work.dao'
import { reflowPages } from '../WorkViewModel'

const task = (id: string, status: WorkTask['status'], position: number) =>
  ({ id, status, position, department_id: 'ops' }) as WorkTask
const pages = (...groups: WorkTask[][]) =>
  ({
    pageParams: [],
    pages: groups.map(data => ({
      data,
      pagination: { limit: 50, count: data.length, cursor: 'x', hasMore: false }
    }))
  }) as InfiniteData<ListResponseType<WorkTask[]>>

const ids = (d: InfiniteData<ListResponseType<WorkTask[]>>) =>
  d.pages.flatMap(p => p.data.map(t => t.id))

describe('reflowPages (optimistic move over cached column pages)', () => {
  it('drops the card from the column it leaves', () => {
    const data = pages([task('a', 'todo', 0), task('b', 'todo', 1)])
    expect(ids(reflowPages(data, data.pages[0].data[0], 'done', null, 'todo'))).toEqual(['b'])
  })

  it('adds the card to the column it joins, before the target', () => {
    const card = task('a', 'todo', 0)
    const data = pages([task('c', 'done', 0), task('d', 'done', 1)])
    const next = reflowPages(data, card, 'done', 'd', 'done')
    expect(ids(next)).toEqual(['c', 'a', 'd'])
  })

  it('keeps the page cursors', () => {
    const data = pages([task('a', 'todo', 0)], [task('b', 'todo', 1)])
    const next = reflowPages(data, data.pages[0].data[0], 'todo', null, 'todo')
    expect(next.pages).toHaveLength(2)
    expect(next.pages[1].pagination?.cursor).toBe('x')
  })
})
