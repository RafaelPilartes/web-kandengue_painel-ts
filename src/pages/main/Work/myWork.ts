import type { WorkTaskCounts } from '@/modules/Api/rest/work.dao'

const openOf = (c: WorkTaskCounts) =>
  c.by_status.todo + c.by_status.in_progress + c.by_status.review

/**
 * "Mine" is the tasks assigned to me OR created by me. The API's filters
 * combine with AND, so the union is exact inclusion–exclusion over three
 * server counts: assigned + created − (assigned AND created).
 */
export function mineTotals(
  assigned: WorkTaskCounts,
  created: WorkTaskCounts,
  both: WorkTaskCounts
) {
  return {
    open: openOf(assigned) + openOf(created) - openOf(both),
    overdue: assigned.overdue + created.overdue - both.overdue
  }
}
