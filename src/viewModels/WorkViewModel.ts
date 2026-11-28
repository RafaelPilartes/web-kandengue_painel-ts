import type {
  WorkProjectStatus,
  WorkTaskStatus
} from '@rafaelpilartes/kandengue-shared/types'
import {
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData
} from '@tanstack/react-query'
import { useEffect } from 'react'
import { useCursorList } from '@/hooks/useCursorList'
import type { ListResponseType } from '@/interfaces/IApiResponse'
import {
  workDAO,
  type WorkProjectInput,
  type WorkTask,
  type WorkTaskFilters,
  type WorkTaskInput
} from '@/modules/Api/rest/work.dao'

const TASKS = ['work-tasks'] as const
const TASK_COUNTS = ['work-task-counts'] as const
const PROJECTS = ['work-projects'] as const
const UNREAD = ['work-unread-count'] as const

type TaskPages = InfiniteData<ListResponseType<WorkTask[]>>
const NOTIFICATIONS = ['work-notifications'] as const

/** Polls: the module reads through the API, not onSnapshot. */
const REFRESH_MS = 30_000

/**
 * One cursor page list of tasks (`Carregar mais` reads the next). Ordered by
 * the API: (position, id).
 */
export function useWorkTasks(
  filters: WorkTaskFilters = {},
  enabled = true
) {
  const list = useCursorList<WorkTask>({
    queryKey: [...TASKS, filters],
    fetchPage: after => workDAO.tasksPage(filters, after),
    enabled,
    refetchInterval: REFRESH_MS
  })
  return {
    tasks: list.items,
    isLoading: list.isLoading,
    isError: !!list.error,
    hasMore: !!list.hasNextPage,
    loadingMore: list.isFetchingNextPage,
    loadMore: () => void list.fetchNextPage()
  }
}

export type WorkTasksState = ReturnType<typeof useWorkTasks>

/** Totals per column from the server; `null` is the old API (404), `undefined` is loading. */
export function useWorkTaskCounts(
  filters: Pick<
    WorkTaskFilters,
    'department_id' | 'project_id' | 'assignee_id' | 'created_by'
  > = {},
  enabled = true
) {
  const query = useQuery({
    queryKey: [...TASK_COUNTS, filters],
    queryFn: () => workDAO.taskCounts(filters),
    refetchInterval: REFRESH_MS,
    enabled
  })
  return {
    counts: query.data,
    isError: query.isError,
    refetch: query.refetch
  }
}

/**
 * The board: ONE cursor page per column (a `status` filter each), so a column
 * of 300 cards reads 50 and "Carregar mais" reads the next 50. Four explicit
 * calls rather than a loop: the hook order must never change.
 */
export function useWorkBoard(filters: WorkTaskFilters, enabled = true) {
  return {
    todo: useWorkTasks({ ...filters, status: 'todo' }, enabled),
    in_progress: useWorkTasks({ ...filters, status: 'in_progress' }, enabled),
    review: useWorkTasks({ ...filters, status: 'review' }, enabled),
    done: useWorkTasks({ ...filters, status: 'done' }, enabled)
  } satisfies Record<WorkTaskStatus, WorkTasksState>
}

/**
 * What the tasks screen and the project page both show: the board (a page per
 * column) or the list (one page), plus the server's totals. Only the visible
 * view reads, so switching view costs one request set, not both.
 */
export function useTaskViews(filters: WorkTaskFilters, view: 'board' | 'list') {
  const board = useWorkBoard(filters, view === 'board')
  const list = useWorkTasks(filters, view === 'list')
  const countsQuery = useWorkTaskCounts(filters)
  const counts = countsQuery.counts
  const columns = Object.values(board)
  const loaded =
    view === 'board' ? columns.flatMap(c => c.tasks) : list.tasks
  return {
    board,
    list,
    counts,
    /** The totals failed to load: `counts` stays undefined, and the screens say so. */
    countsError: countsQuery.isError,
    /** Everything the visible view has loaded, for finding the open task. */
    loaded,
    isLoading:
      view === 'board' ? columns.some(c => c.isLoading) : list.isLoading,
    isError: view === 'board' ? columns.some(c => c.isError) : list.isError
  }
}

/** Places `task` before `beforeId` (null: at the end) of `status`, renumbering like the server does. */
export function moveLocally(
  tasks: WorkTask[],
  taskId: string,
  status: WorkTaskStatus,
  beforeId: string | null
): WorkTask[] {
  const task = tasks.find(t => t.id === taskId)
  if (!task) return tasks
  const column = tasks
    .filter(
      t =>
        t.id !== taskId &&
        t.status === status &&
        t.department_id === task.department_id
    )
    .sort((a, b) => a.position - b.position)
  const index = beforeId ? column.findIndex(t => t.id === beforeId) : -1
  const at = index === -1 ? column.length : index
  const ordered = [
    ...column.slice(0, at),
    { ...task, status },
    ...column.slice(at)
  ]
  const renumbered = new Map(
    ordered.map((t, i) => [t.id, { ...t, position: i }])
  )
  return tasks.map(t => renumbered.get(t.id) ?? t)
}

export function useTaskMutations() {
  const queryClient = useQueryClient()
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: TASKS })
    queryClient.invalidateQueries({ queryKey: TASK_COUNTS })
    queryClient.invalidateQueries({ queryKey: PROJECTS })
  }

  const create = useMutation({
    mutationFn: (input: WorkTaskInput) => workDAO.createTask(input),
    onSuccess: refresh
  })
  const update = useMutation({
    mutationFn: (v: { id: string; values: Partial<WorkTaskInput> }) =>
      workDAO.updateTask(v.id, v.values),
    onSuccess: refresh
  })
  const archive = useMutation({
    mutationFn: (taskId: string) => workDAO.archiveTask(taskId),
    onSuccess: refresh
  })

  /** Optimistic: the card lands at once and goes back if the API refuses. */
  const move = useMutation({
    mutationFn: (v: {
      id: string
      status: WorkTaskStatus
      beforeId: string | null
    }) => workDAO.moveTask(v.id, { status: v.status, before_id: v.beforeId }),
    onMutate: async v => {
      await queryClient.cancelQueries({ queryKey: TASKS })
      const snapshots = queryClient.getQueriesData<TaskPages>({
        queryKey: TASKS
      })
      const moving = findTask(snapshots, v.id)
      for (const [key, data] of snapshots) {
        if (!data || !moving) continue
        // A column query is keyed by its `status`: the card leaves it or joins it.
        const scope = (key[1] as WorkTaskFilters | undefined)?.status
        queryClient.setQueryData(
          key,
          reflowPages(data, moving, v.status, v.beforeId, scope)
        )
      }
      return { snapshots }
    },
    onError: (_err, _v, context) => {
      for (const [key, data] of context?.snapshots ?? [])
        queryClient.setQueryData(key, data)
    },
    onSettled: refresh
  })

  return { create, update, archive, move }
}

/** Runs `fn` over the tasks of every page of a cached list. */
function mapPages(data: TaskPages | undefined, fn: (t: WorkTask) => WorkTask) {
  return data && {
    ...data,
    pages: data.pages.map(p => ({ ...p, data: p.data.map(fn) }))
  }
}

const findTask = (
  snapshots: [unknown, TaskPages | undefined][],
  taskId: string
) =>
  snapshots
    .flatMap(([, data]) => data?.pages.flatMap(p => p.data) ?? [])
    .find(t => t.id === taskId)

/**
 * The cached list after `task` is dropped before `beforeId` of `status`. `scope`
 * is the column the list holds (undefined: every status): a card moving out of
 * a column list leaves it, one moving in joins it. Everything lands on the first
 * page; the cursors of the last page are kept, so "Carregar mais" still works.
 */
export function reflowPages(
  data: TaskPages,
  task: WorkTask,
  status: WorkTaskStatus,
  beforeId: string | null,
  scope?: WorkTaskStatus
): TaskPages {
  const flat = data.pages.flatMap(p => p.data)
  let next: WorkTask[]
  if (scope && scope !== status) next = flat.filter(t => t.id !== task.id)
  else {
    const base = flat.some(t => t.id === task.id) ? flat : [...flat, task]
    next = moveLocally(base, task.id, status, beforeId).sort(
      (a, b) => a.position - b.position
    )
  }
  return {
    ...data,
    pages: data.pages.map((p, i) => ({ ...p, data: i === 0 ? next : [] }))
  }
}

/** Puts the task the API returned into every cached list, so the drawer and the board agree at once. */
function replaceTask(data: TaskPages | undefined, next: WorkTask) {
  return mapPages(data, t => (t.id === next.id ? next : t))
}

/**
 * The checklist of one task. Ticking is optimistic, like the board's drag:
 * the box turns at once and turns back if the API refuses.
 */
export function useTaskSteps(taskId: string | null) {
  const queryClient = useQueryClient()
  const settle = (task: WorkTask) => {
    queryClient.setQueriesData<TaskPages>({ queryKey: TASKS }, data =>
      replaceTask(data, task)
    )
    queryClient.setQueryData(['work-task', task.id], task)
    queryClient.invalidateQueries({ queryKey: TASKS })
    queryClient.invalidateQueries({ queryKey: TASK_COUNTS })
    queryClient.invalidateQueries({ queryKey: PROJECTS })
  }
  const add = useMutation({
    mutationFn: (v: { text: string; assignee_id: string | null }) =>
      workDAO.addStep(taskId as string, v),
    onSuccess: settle
  })
  const edit = useMutation({
    mutationFn: (v: {
      itemId: string
      values: Partial<{ text: string; assignee_id: string | null }>
    }) => workDAO.updateStep(taskId as string, v.itemId, v.values),
    onSuccess: settle
  })
  const remove = useMutation({
    mutationFn: (itemId: string) =>
      workDAO.removeStep(taskId as string, itemId),
    onSuccess: settle
  })
  const toggle = useMutation({
    mutationFn: (v: { itemId: string; done: boolean }) =>
      workDAO.updateStep(taskId as string, v.itemId, { done: v.done }),
    onMutate: async v => {
      await queryClient.cancelQueries({ queryKey: TASKS })
      const snapshots = queryClient.getQueriesData<TaskPages>({
        queryKey: TASKS
      })
      queryClient.setQueriesData<TaskPages>({ queryKey: TASKS }, data =>
        mapPages(data, t =>
          t.id === taskId
            ? {
                ...t,
                checklist: t.checklist.map(i =>
                  i.id === v.itemId ? { ...i, done: v.done } : i
                )
              }
            : t
        )
      )
      return { snapshots }
    },
    onError: (_err, _v, context) => {
      for (const [key, data] of context?.snapshots ?? [])
        queryClient.setQueryData(key, data)
    },
    onSuccess: settle
  })
  return { add, edit, remove, toggle }
}

/** A task by id, for a drawer opened from a link or a calendar cell the lists have not loaded. */
export function useOpenTask(openId: string | null, loaded: WorkTask[]) {
  const fromList = loaded.find(t => t.id === openId) ?? null
  const fetched = useQuery({
    queryKey: ['work-task', openId],
    queryFn: () => workDAO.task(openId as string),
    enabled: !!openId && !fromList
  })
  return fromList ?? fetched.data ?? null
}

/** Comments, oldest first, one cursor page at a time. */
export function useTaskComments(taskId: string | null) {
  const queryClient = useQueryClient()
  const key = ['work-comments', taskId]
  const list = useCursorList({
    queryKey: key,
    fetchPage: after => workDAO.commentsPage(taskId as string, after),
    enabled: !!taskId
  })
  const add = useMutation({
    mutationFn: (body: string) => workDAO.addComment(taskId as string, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: key })
  })
  return {
    comments: list.items,
    isLoading: list.isLoading,
    hasMore: !!list.hasNextPage,
    loadingMore: list.isFetchingNextPage,
    loadMore: () => void list.fetchNextPage(),
    add
  }
}

/** One status tab of the project list, cursor-paged (ordered by name by the API). */
export function useWorkProjectList(status: WorkProjectStatus) {
  const list = useCursorList({
    queryKey: [...PROJECTS, 'list', status],
    fetchPage: after => workDAO.projectsPage({ status }, after),
    refetchInterval: REFRESH_MS
  })
  return {
    projects: list.items,
    isLoading: list.isLoading,
    hasMore: !!list.hasNextPage,
    loadingMore: list.isFetchingNextPage,
    loadMore: () => void list.fetchNextPage()
  }
}

/** The tab counts, served by the list endpoint as `status_counts` (a page of one is enough). */
export function useProjectStatusCounts() {
  const query = useQuery({
    queryKey: [...PROJECTS, 'status-counts'],
    queryFn: async () => (await workDAO.projectsPage({}, undefined, 1)).statusCounts,
    refetchInterval: REFRESH_MS
  })
  return query.data
}

/**
 * Every project, for pickers and name lookups (the task form, the drawer's
 * project name, the board filter). Reads pages until the end: projects are a
 * few dozen, and a select needs all of them. Not a screen's list.
 */
export function useWorkProjects() {
  const list = useCursorList({
    queryKey: [...PROJECTS, 'all'],
    fetchPage: after => workDAO.projectsPage({}, after, 100)
  })
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = list
  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage])
  return { projects: list.items, isLoading: list.isLoading }
}

export function useProjectMutations() {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: PROJECTS })
  const create = useMutation({
    mutationFn: (input: WorkProjectInput) => workDAO.createProject(input),
    onSuccess: refresh
  })
  const update = useMutation({
    mutationFn: (v: { id: string; values: Partial<WorkProjectInput> }) =>
      workDAO.updateProject(v.id, v.values),
    onSuccess: refresh
  })
  return { create, update }
}

/**
 * The project's summary from the server. `summary` is `null` for the old API
 * (404) and `undefined` while loading or after an error: read `isLoading` and
 * `isError` to tell those apart.
 */
export function useProjectSummary(projectId: string) {
  const query = useQuery({
    queryKey: ['work-project-summary', projectId],
    queryFn: () => workDAO.projectSummary(projectId),
    refetchInterval: REFRESH_MS
  })
  return {
    summary: query.data,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch
  }
}

export function useWorkReport(
  departmentId: string | undefined,
  enabled: boolean
) {
  const query = useQuery({
    queryKey: ['work-report', departmentId ?? 'all'],
    queryFn: () => workDAO.report(departmentId),
    enabled
  })
  return {
    report: query.data,
    isLoading: query.isLoading,
    isError: query.isError
  }
}

/**
 * The bell, polled.
 *
 * ── Why polling and not an `onSnapshot` ──
 * `workNotifications` has NO rule in `firestore.rules`, so the catch-all
 * denies it: a listener would need a new rule, written and tested in the
 * emulator and uploaded to production — an owner's step — for something the
 * API already serves. And the API filter is server-side: it returns only the
 * signed-in admin's unread. A rule would have to trust the client to constrain
 * its own query, which is a weaker guarantee for the same screen.
 *
 * ⚠️ 20 seconds, not 60, and `refetchOnWindowFocus` left at its default: with
 * the browser push delivering immediately, the poll is the fallback for a tab
 * that stays open, and react-query pauses it while the window is in the
 * background anyway. Decided on 2026-10-31; see `docs/decisions.md`.
 */
const NOTIFICATIONS_REFRESH_MS = 20_000

export function useWorkNotifications() {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: NOTIFICATIONS,
    queryFn: workDAO.notifications,
    refetchInterval: NOTIFICATIONS_REFRESH_MS
  })
  // The badge number comes from the API's own count; the list is the newest 50.
  const count = useQuery({
    queryKey: UNREAD,
    queryFn: workDAO.unreadCount,
    refetchInterval: NOTIFICATIONS_REFRESH_MS
  })
  const markRead = useMutation({
    mutationFn: (ids: string[]) => workDAO.markRead(ids),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: NOTIFICATIONS })
      queryClient.invalidateQueries({ queryKey: UNREAD })
    }
  })
  const notifications = query.data ?? []
  return {
    notifications,
    // ⚠️ TEMPORARY: `null` is the old API without `/unread-count` (404); then
    // the badge is the list length, as before (and stops at 50).
    unread: count.data ?? notifications.length,
    markRead
  }
}
