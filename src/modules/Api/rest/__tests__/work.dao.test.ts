import { beforeEach, describe, expect, it, vi } from 'vitest'

const get = vi.fn()
vi.mock('@/modules/Api/rest/Api.dao', () => ({ default: { get } }))

const { workDAO } = await import('@/modules/Api/rest/work.dao')
const { legacyFilter, normalizePage } = await import(
  '@/modules/Api/rest/workPages'
)

const task = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  status: 'todo',
  created_by: 'me',
  assignee_ids: [],
  archived: false,
  ...extra
})
const notFound = Object.assign(new Error('not found'), { status: 404 })

beforeEach(() => {
  get.mockReset()
})

describe('normalizePage (old array vs new envelope)', () => {
  it('reads the new envelope', () => {
    const page = normalizePage<{ id: string }>(
      { tasks: [{ id: 'a' }], next_cursor: 'a', has_more: true },
      'tasks'
    )
    expect(page).toMatchObject({
      items: [{ id: 'a' }],
      next_cursor: 'a',
      has_more: true
    })
  })

  it('reads the old bare array as a single, final page', () => {
    const page = normalizePage<{ id: string }>([{ id: 'a' }, { id: 'b' }], 'tasks')
    expect(page).toMatchObject({
      items: [{ id: 'a' }, { id: 'b' }],
      next_cursor: null,
      has_more: false
    })
  })

  it('applies the filters the old API ignored when given an array', () => {
    const old = [
      task('a', { status: 'todo' }),
      task('b', { status: 'done' }),
      task('c', { status: 'todo', created_by: 'other' }),
      task('d', { status: 'todo', archived: true })
    ]
    const page = normalizePage<{ id: string }>(old, 'tasks', items =>
      legacyFilter(items as never[], { status: 'todo', created_by: 'me' })
    )
    expect(page.items.map(t => t.id)).toEqual(['a'])
  })
})

describe('workDAO list endpoints', () => {
  it('sends the cursor and limit and maps the envelope for useCursorList', async () => {
    get.mockResolvedValue({
      tasks: [task('a')],
      next_cursor: 'a',
      has_more: true
    })
    const res = await workDAO.tasksPage({ status: 'todo' }, 'zz')
    const url = get.mock.calls[0][0] as string
    expect(url).toContain('status=todo')
    expect(url).toContain('cursor=zz')
    expect(url).toContain('limit=50')
    expect(res.pagination).toMatchObject({ cursor: 'a', hasMore: true })
    expect(res.data).toHaveLength(1)
  })

  it('still works against an API that answers with a bare array', async () => {
    get.mockResolvedValue([task('a'), task('b', { status: 'done' })])
    const res = await workDAO.tasksPage({ status: 'todo' })
    expect(res.data.map(t => t.id)).toEqual(['a'])
    expect(res.pagination?.hasMore).toBe(false)
  })

  it('reads comments from either shape', async () => {
    get.mockResolvedValueOnce({
      comments: [{ id: 'c1' }],
      next_cursor: null,
      has_more: false
    })
    expect((await workDAO.commentsPage('t1')).data).toEqual([{ id: 'c1' }])
    get.mockResolvedValueOnce([{ id: 'c2' }])
    expect((await workDAO.commentsPage('t1')).data).toEqual([{ id: 'c2' }])
  })

  it('reads projects and status_counts, or no counts from the old array', async () => {
    get.mockResolvedValueOnce({
      projects: [{ id: 'p1' }],
      next_cursor: null,
      has_more: false,
      status_counts: { active: 3, completed: 1, archived: 0 }
    })
    const fresh = await workDAO.projectsPage()
    expect(fresh.statusCounts).toEqual({ active: 3, completed: 1, archived: 0 })
    get.mockResolvedValueOnce([{ id: 'p1', status: 'active' }])
    const old = await workDAO.projectsPage({ status: 'active' })
    expect(old.statusCounts).toBeNull()
    expect(old.data).toHaveLength(1)
  })
})

describe('404 fallbacks for endpoints an old API lacks', () => {
  it('returns null for tasks/counts, projects summary and unread-count', async () => {
    get.mockImplementation(async () => {
      throw notFound
    })
    expect(await workDAO.taskCounts({})).toBeNull()
    expect(await workDAO.projectSummary('p1')).toBeNull()
    expect(await workDAO.unreadCount()).toBeNull()
  })

  it('returns the served values when the endpoints exist', async () => {
    get.mockResolvedValueOnce({
      by_status: { todo: 1, in_progress: 2, review: 0, done: 4 },
      overdue: 1,
      total: 7
    })
    expect((await workDAO.taskCounts({}))?.total).toBe(7)
    get.mockResolvedValueOnce({ unread_count: 120 })
    expect(await workDAO.unreadCount()).toBe(120)
  })

  it('does not swallow other errors', async () => {
    get.mockImplementation(async () => {
      throw Object.assign(new Error('boom'), { status: 500 })
    })
    await expect(workDAO.taskCounts({})).rejects.toThrow('boom')
    await expect(workDAO.unreadCount()).rejects.toThrow('boom')
  })
})
