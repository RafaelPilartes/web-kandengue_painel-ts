import {
  WORK_TASK_PRIORITY_LABELS,
  WORK_TASK_STATUS_LABELS
} from '@rafaelpilartes/kandengue-shared/constants'
import { DataRow, DataTable, type DataTableColumn } from '@/components/list/DataTable'
import { AvatarStack } from '@/components/ui/avatar-stack'
import { Badge } from '@/components/ui/badge'
import type { WorkTask } from '@/modules/Api/rest/work.dao'
import { formatDay, isOverdue, PRIORITY_TONE, useWorkContext } from '../shared'

const COLUMNS: DataTableColumn[] = [
  { key: 'title', header: 'Tarefa', mobile: 'title' },
  { key: 'status', header: 'Estado' },
  { key: 'priority', header: 'Prioridade' },
  { key: 'due', header: 'Prazo', mobileLabel: true },
  { key: 'people', header: 'Pessoas' }
]

/** Summary list: the department and the steps live in the task drawer. */
export function TaskTable({
  tasks,
  onOpen
}: {
  tasks: WorkTask[]
  onOpen: (task: WorkTask) => void
}) {
  const ctx = useWorkContext()
  return (
    <DataTable
      columns={COLUMNS}
      caption="Tarefas"
      // Loading, error and empty states are rendered by the page around this table.
      state={{ isLoading: false, isError: false, isEmpty: tasks.length === 0 }}
      empty={{ title: 'Ainda não há tarefas' }}
    >
      {tasks.map(t => (
        <DataRow key={t.id} onOpen={() => onOpen(t)} label={`Abrir ${t.title}`}>
          <td className="px-3 py-3">
            <button
              type="button"
              onClick={() => onOpen(t)}
              className="text-left font-medium text-dark hover:text-primary-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200 rounded dark:text-light"
            >
              {t.title}
            </button>
          </td>
          <td className="px-3 py-3">{WORK_TASK_STATUS_LABELS[t.status]}</td>
          <td className="px-3 py-3">
            <Badge tone={PRIORITY_TONE[t.priority]}>
              {WORK_TASK_PRIORITY_LABELS[t.priority]}
            </Badge>
          </td>
          <td
            className={
              isOverdue(t)
                ? 'px-3 py-3 font-medium text-red-600 dark:text-red-400'
                : 'px-3 py-3'
            }
          >
            {formatDay(t.due_date)}
          </td>
          <td className="px-3 py-3">
            {t.assignee_ids.length ? (
              <AvatarStack names={ctx.peopleNames(t.assignee_ids)} />
            ) : (
              <span className="text-gray-400">—</span>
            )}
          </td>
        </DataRow>
      ))}
    </DataTable>
  )
}
