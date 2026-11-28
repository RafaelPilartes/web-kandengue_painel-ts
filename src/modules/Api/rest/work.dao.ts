import type {
  WorkProjectStatus,
  WorkTaskPriority,
  WorkTaskStatus
} from '@rafaelpilartes/kandengue-shared/types'
import ApiDAO from './Api.dao'
import {
  isMissingEndpoint,
  legacyFilter,
  normalizePage,
  toListResponse
} from './workPages'

/** Dates are ISO strings: the API serialises Firestore timestamps. */
export type WorkTask = {
  id: string
  title: string
  description: string
  department_id: string
  project_id: string | null
  assignee_ids: string[]
  priority: WorkTaskPriority
  status: WorkTaskStatus
  due_date: string | null
  position: number
  completed_at: string | null
  checklist: WorkChecklistItem[]
  archived: boolean
  created_by: string
  created_at: string | null
  updated_at: string | null
}

/** One step of a task, for one of its people or (assignee_id null) anyone. */
export type WorkChecklistItem = {
  id: string
  text: string
  assignee_id: string | null
  done: boolean
  done_by: string | null
  done_at: string | null
}

export type WorkTaskInput = {
  title: string
  description?: string
  department_id: string
  project_id?: string | null
  assignee_ids?: string[]
  priority?: WorkTaskPriority
  due_date?: string | null
}

export type WorkTaskFilters = Partial<{
  department_id: string
  project_id: string
  assignee_id: string
  created_by: string
  status: WorkTaskStatus
  due_from: string
  due_to: string
}>

/** Totals per column for the same filters, counted on the server. */
export type WorkTaskCounts = {
  by_status: Record<WorkTaskStatus, number>
  overdue: number
  total: number
}

export type WorkProjectSummary = {
  project_id: string
  by_status: Record<WorkTaskStatus, number>
  overdue: number
  task_count: number
  /** done / task_count, 0 to 1. */
  progress: number
  by_assignee: {
    admin_id: string
    name: string
    open: number
    overdue: number
  }[]
}

export type WorkComment = {
  id: string
  task_id: string
  author_id: string
  body: string
  created_at: string | null
}

export type WorkProject = {
  id: string
  name: string
  description: string
  department_id: string
  owner_id: string
  due_date: string | null
  status: WorkProjectStatus
  /** done / task_count, 0 to 1. */
  progress: number
  task_count: number
  overdue_count: number
  created_at: string | null
}

export type WorkProjectInput = {
  name: string
  description?: string
  department_id: string
  owner_id: string
  due_date?: string | null
  status?: WorkProjectStatus
}

export type WorkReport = {
  by_department: {
    department_id: string
    name: string
    todo: number
    in_progress: number
    review: number
    done: number
    overdue: number
  }[]
  by_assignee: {
    admin_id: string
    name: string
    open: number
    overdue: number
    /** Their unticked checklist steps on open tasks. */
    open_steps: number
  }[]
}

export type WorkNotification = {
  id: string
  kind:
    | 'task_assigned'
    | 'task_status_changed'
    | 'task_commented'
    | 'task_due_soon'
    | 'checklist_assigned'
  task_id: string
  task_title: string
  actor_id: string
  created_at: string | null
}

const BASE = '/api/v1/admin/work'
/** Rows per page; the API caps `limit` at 100. */
const PAGE_SIZE = 50
const id = (v: string) => encodeURIComponent(v)
const query = (filters: Record<string, string | undefined>) => {
  const params = new URLSearchParams(
    Object.entries(filters).filter((e): e is [string, string] => !!e[1])
  ).toString()
  return params ? `?${params}` : ''
}

export const workDAO = {
  /** One cursor page of tasks; `after` is the previous page's `next_cursor`. */
  tasksPage: async (
    filters: WorkTaskFilters = {},
    after?: string,
    limit = PAGE_SIZE
  ) => {
    const body = await ApiDAO.get<unknown>(
      `${BASE}/tasks${query({ ...filters, limit: String(limit), cursor: after })}`
    )
    return toListResponse(
      normalizePage<WorkTask>(body, 'tasks', items =>
        legacyFilter(items, filters)
      )
    )
  },
  /**
   * Totals per column, or `null` when the API does not have the endpoint yet
   * (404) — the caller then falls back to what it has loaded.
   * ⚠️ TEMPORARY: remove the `null` path once the API is live everywhere.
   */
  taskCounts: async (
    filters: Pick<
      WorkTaskFilters,
      'department_id' | 'project_id' | 'assignee_id' | 'created_by'
    > = {}
  ): Promise<WorkTaskCounts | null> => {
    try {
      return await ApiDAO.get<WorkTaskCounts>(
        `${BASE}/tasks/counts${query(filters)}`
      )
    } catch (error) {
      if (isMissingEndpoint(error)) return null
      throw error
    }
  },
  task: (taskId: string) => ApiDAO.get<WorkTask>(`${BASE}/tasks/${id(taskId)}`),
  createTask: (body: WorkTaskInput) =>
    ApiDAO.post<WorkTask>(`${BASE}/tasks`, body),
  updateTask: (taskId: string, body: Partial<WorkTaskInput>) =>
    ApiDAO.patch<WorkTask>(`${BASE}/tasks/${id(taskId)}`, body),
  archiveTask: (taskId: string) =>
    ApiDAO.post<null>(`${BASE}/tasks/${id(taskId)}/archive`, {}),
  /** `before_id` null puts the task at the end of the column. */
  moveTask: (
    taskId: string,
    body: { status: WorkTaskStatus; before_id: string | null }
  ) => ApiDAO.post<WorkTask>(`${BASE}/tasks/${id(taskId)}/move`, body),
  addStep: (
    taskId: string,
    body: { text: string; assignee_id: string | null }
  ) => ApiDAO.post<WorkTask>(`${BASE}/tasks/${id(taskId)}/checklist`, body),
  updateStep: (
    taskId: string,
    itemId: string,
    body: Partial<{ text: string; assignee_id: string | null; done: boolean }>
  ) =>
    ApiDAO.patch<WorkTask>(
      `${BASE}/tasks/${id(taskId)}/checklist/${id(itemId)}`,
      body
    ),
  removeStep: (taskId: string, itemId: string) =>
    ApiDAO.delete<WorkTask>(
      `${BASE}/tasks/${id(taskId)}/checklist/${id(itemId)}`
    ),
  /** Oldest first, as the API serves them. */
  commentsPage: async (taskId: string, after?: string, limit = PAGE_SIZE) => {
    const body = await ApiDAO.get<unknown>(
      `${BASE}/tasks/${id(taskId)}/comments${query({ limit: String(limit), cursor: after })}`
    )
    return toListResponse(normalizePage<WorkComment>(body, 'comments'))
  },
  addComment: (taskId: string, body: string) =>
    ApiDAO.post<{ id: string }>(`${BASE}/tasks/${id(taskId)}/comments`, {
      body
    }),
  projectsPage: async (
    filters: { status?: WorkProjectStatus } = {},
    after?: string,
    limit = PAGE_SIZE
  ) => {
    const body = await ApiDAO.get<unknown>(
      `${BASE}/projects${query({ ...filters, limit: String(limit), cursor: after })}`
    )
    const page = normalizePage<WorkProject>(body, 'projects', items =>
      filters.status ? items.filter(p => p.status === filters.status) : items
    )
    const counts = page.raw?.status_counts
    return {
      ...toListResponse(page),
      /** Absent on the old API: the screen then shows no tab counts. */
      statusCounts:
        counts && typeof counts === 'object'
          ? (counts as Record<string, number>)
          : null
    }
  },
  /** `null` on a 404 (old API, or no such project): the caller falls back. */
  projectSummary: async (
    projectId: string
  ): Promise<WorkProjectSummary | null> => {
    try {
      return await ApiDAO.get<WorkProjectSummary>(
        `${BASE}/projects/${id(projectId)}/summary`
      )
    } catch (error) {
      if (isMissingEndpoint(error)) return null
      throw error
    }
  },
  createProject: (body: WorkProjectInput) =>
    ApiDAO.post<{ id: string }>(`${BASE}/projects`, body),
  updateProject: (projectId: string, body: Partial<WorkProjectInput>) =>
    ApiDAO.patch<null>(`${BASE}/projects/${id(projectId)}`, body),
  report: (departmentId?: string) =>
    ApiDAO.get<WorkReport>(
      `${BASE}/reports/summary${query({ department_id: departmentId })}`
    ),
  notifications: () => ApiDAO.get<WorkNotification[]>(`${BASE}/notifications`),
  /** The bell's number; `null` when the API does not have it yet (404). */
  unreadCount: async (): Promise<number | null> => {
    try {
      const body = await ApiDAO.get<{ unread_count: number }>(
        `${BASE}/notifications/unread-count`
      )
      return body.unread_count
    } catch (error) {
      if (isMissingEndpoint(error)) return null
      throw error
    }
  },
  markRead: (ids: string[] = []) =>
    ApiDAO.post<null>(`${BASE}/notifications/read`, { ids })
}
