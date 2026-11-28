import type { ListResponseType } from '@/interfaces/IApiResponse'

/**
 * Normalisers for the work module's list endpoints.
 *
 * ── Why both shapes are accepted ──
 * The API used to answer `GET /work/tasks`, `/work/projects` and
 * `/work/tasks/:id/comments` with a bare array, and now answers
 * `{ <key>: [...], next_cursor, has_more }`. The panel is uploaded by hand and
 * the API merge is a separate step, so either can go live first: this accepts
 * both, and the panel works in either order.
 *
 * ⚠️ TEMPORARY: once the API with the envelope AND this panel are both live,
 * delete the `Array.isArray` branches (and `legacyFilter`) and read the
 * envelope only.
 */
export type CursorPage<T> = {
  items: T[]
  next_cursor: string | null
  has_more: boolean
}

type TaskLike = {
  status?: string
  created_by?: string
  assignee_ids?: string[]
  department_id?: string
  project_id?: string | null
  due_date?: string | null
  archived?: boolean
}

export type LegacyTaskFilters = Partial<{
  status: string
  created_by: string
  assignee_id: string
  department_id: string
  project_id: string
  due_from: string
  due_to: string
}>

/**
 * ⚠️ TEMPORARY. The old API ignored `status`, `created_by` and `limit`, so a
 * board column asking for `status=todo` would receive every task. When the
 * body is a bare array the filters are applied here instead.
 */
export function legacyFilter<T extends TaskLike>(
  tasks: T[],
  f: LegacyTaskFilters
): T[] {
  return tasks.filter(
    t =>
      !t.archived &&
      (!f.status || t.status === f.status) &&
      (!f.created_by || t.created_by === f.created_by) &&
      (!f.assignee_id || t.assignee_ids?.includes(f.assignee_id)) &&
      (!f.department_id || t.department_id === f.department_id) &&
      (!f.project_id || t.project_id === f.project_id) &&
      (!f.due_from || (!!t.due_date && t.due_date >= f.due_from)) &&
      (!f.due_to || (!!t.due_date && t.due_date <= f.due_to))
  )
}

/** Reads a list body of either shape; `key` names the array inside the envelope. */
export function normalizePage<T>(
  body: unknown,
  key: string,
  legacy: (items: T[]) => T[] = items => items
): CursorPage<T> & { raw: Record<string, unknown> | null } {
  if (Array.isArray(body))
    return {
      items: legacy(body as T[]),
      next_cursor: null,
      has_more: false,
      raw: null
    }
  const envelope = (body ?? {}) as Record<string, unknown>
  return {
    items: (Array.isArray(envelope[key]) ? envelope[key] : []) as T[],
    next_cursor:
      typeof envelope.next_cursor === 'string' ? envelope.next_cursor : null,
    has_more: envelope.has_more === true,
    raw: envelope
  }
}

/** The shape `useCursorList` reads. */
export function toListResponse<T>(page: CursorPage<T>): ListResponseType<T[]> {
  return {
    data: page.items,
    pagination: {
      limit: null,
      count: page.items.length,
      cursor: page.next_cursor,
      hasMore: page.has_more
    }
  }
}

/** True for the 404 an old API answers on an endpoint it does not have yet. */
export const isMissingEndpoint = (error: unknown) =>
  (error as { status?: number | null } | null)?.status === 404
