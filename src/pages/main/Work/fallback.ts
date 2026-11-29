import { WORK_TASK_STATUSES } from '@rafaelpilartes/kandengue-shared/constants'
import type {
  WorkProjectSummary,
  WorkTask,
  WorkTaskCounts
} from '@/modules/Api/rest/work.dao'

/*
 * ⚠️ TEMPORARY — every function here exists only for the window in which the
 * panel is live and the API's count endpoints are not (they answer 404).
 * They compute from whatever tasks are loaded, which is what the screens did
 * before the API served totals. Delete this file, and the `?? fromTasks`
 * fallbacks that call it, once the API with `/tasks/counts` and
 * `/projects/:id/summary` is in production.
 */

const open = (t: WorkTask) => t.status !== 'done'
const late = (t: WorkTask, now: Date) =>
  open(t) && !!t.due_date && new Date(t.due_date) < now

export function countsFromTasks(
  tasks: WorkTask[],
  now = new Date()
): WorkTaskCounts {
  const by_status = { todo: 0, in_progress: 0, review: 0, done: 0 }
  for (const t of tasks) by_status[t.status] += 1
  return {
    by_status,
    overdue: tasks.filter(t => late(t, now)).length,
    total: tasks.length
  }
}

export function summaryFromTasks(
  projectId: string,
  tasks: WorkTask[],
  now = new Date()
): WorkProjectSummary {
  const counts = countsFromTasks(tasks, now)
  const people = [...new Set(tasks.flatMap(t => t.assignee_ids))]
  return {
    project_id: projectId,
    by_status: Object.fromEntries(
      WORK_TASK_STATUSES.map(s => [s, counts.by_status[s]])
    ) as WorkProjectSummary['by_status'],
    overdue: counts.overdue,
    task_count: counts.total,
    progress: counts.total ? counts.by_status.done / counts.total : 0,
    by_assignee: people.map(admin_id => {
      const theirs = tasks.filter(t => t.assignee_ids.includes(admin_id))
      return {
        admin_id,
        name: '',
        open: theirs.filter(open).length,
        overdue: theirs.filter(t => late(t, now)).length
      }
    })
  }
}
