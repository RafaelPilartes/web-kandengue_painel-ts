import { WORK_PROJECT_STATUS_LABELS } from '@rafaelpilartes/kandengue-shared/constants'
import type { WorkProjectStatus } from '@rafaelpilartes/kandengue-shared/types'
import { AlertTriangle, ChevronRight, FolderKanban, Plus } from 'lucide-react'
import { useState } from 'react'
import { LoadMore } from '@/components/LoadMore'
import { Link, useNavigate } from 'react-router-dom'
import { AvatarStack } from '@/components/ui/avatar-stack'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader } from '@/components/ui/page-header'
import { Panel } from '@/components/ui/panel'
import { Segmented } from '@/components/ui/segmented'
import { cn } from '@/lib/tailwind-merge'
import {
  useProjectStatusCounts,
  useWorkProjectList
} from '@/viewModels/WorkViewModel'
import {
  formatDay,
  projectPath,
  useWorkContext
} from '../shared'
import { ProgressBar } from '../Tasks/TaskChecklist'
import { ProjectFormModal } from './ProjectFormModal'

export function WorkProjectsPage() {
  const ctx = useWorkContext()
  const navigate = useNavigate()
  const [creating, setCreating] = useState(false)
  const [status, setStatus] = useState<WorkProjectStatus>('active')
  // One cursor page list per status tab, ordered by name by the API; the tab
  // counts are the API's `status_counts`.
  const {
    projects: shown,
    isLoading,
    hasMore,
    loadingMore,
    loadMore
  } = useWorkProjectList(status)
  // ⚠️ TEMPORARY: `null` is the old API with no `status_counts`; the tabs then show no number.
  const counts = useProjectStatusCounts()

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader
        title="Projectos"
        description="Cada projecto junta as tarefas de uma entrega. Abra um para ver o quadro, as pessoas e o que está atrasado."
        actions={
          ctx.canManageProjects && (
            <Button
              icon={<Plus size={16} aria-hidden />}
              onClick={() => setCreating(true)}
            >
              Novo projecto
            </Button>
          )
        }
      />

      <Panel>
        <Segmented
          label="Estado dos projectos"
          value={status}
          onChange={setStatus}
          options={(['active', 'completed', 'archived'] as const).map(s => ({
            value: s,
            label:
              s === 'active'
                ? 'Activos'
                : s === 'completed'
                  ? 'Concluídos'
                  : 'Arquivados',
            count: counts?.[s]
          }))}
        />

        {isLoading ? (
          <p className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">
            A carregar projectos…
          </p>
        ) : shown.length === 0 ? (
          <EmptyState
            icon={<FolderKanban size={36} />}
            title={
              status === 'active' && counts?.active === 0 && !counts.completed && !counts.archived
                ? 'Ainda não há projectos'
                : `Nenhum projecto ${WORK_PROJECT_STATUS_LABELS[status].toLowerCase()}`
            }
            description={
              (counts?.active ?? 0) + (counts?.completed ?? 0) + (counts?.archived ?? 0) > 0
                ? 'Os outros estão nos separadores ao lado.'
                : ctx.canManageProjects
                  ? 'Crie um projecto para juntar as tarefas de uma mesma entrega.'
                  : 'Quando o seu Gestor criar projectos, aparecem aqui.'
            }
          />
        ) : (
          <div className="flex flex-col">
            <div
              aria-hidden
              className="hidden grid-cols-[minmax(0,1fr)_7rem_12rem_6rem_1.25rem] gap-4 border-b border-gray-200 px-3 pb-2 text-xs font-medium text-gray-500 lg:grid dark:border-gray-700 dark:text-gray-400"
            >
              <span>Projecto</span>
              <span>Pessoas</span>
              <span>Progresso</span>
              <span>Prazo</span>
              <span />
            </div>
            <ul className="flex flex-col divide-y divide-gray-200 dark:divide-gray-700">
              {shown.map(p => {
                // Served by the API per project; no task is read here.
                const total = p.task_count
                const done = Math.round(p.progress * total)
                const late = p.overdue_count
                const pastDue =
                  p.status === 'active' &&
                  !!p.due_date &&
                  new Date(p.due_date) < new Date()
                return (
                  <li key={p.id}>
                    <Link
                      to={projectPath(p.id)}
                      className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 rounded-md px-3 py-4 transition-colors hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200 lg:grid-cols-[minmax(0,1fr)_7rem_12rem_6rem_1.25rem] dark:hover:bg-gray-700/40"
                    >
                      <div className="flex min-w-0 flex-col gap-1">
                        <span className="truncate text-base font-semibold text-dark group-hover:text-primary-200 dark:text-light">
                          {p.name}
                        </span>
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
                          {ctx.departmentName(p.department_id)} · responsável{' '}
                          {ctx.adminName(p.owner_id)}
                          {late > 0 && (
                            <span className="inline-flex items-center gap-1 font-medium text-red-600 dark:text-red-400">
                              <AlertTriangle size={12} aria-hidden />
                              {late} {late === 1 ? 'atrasada' : 'atrasadas'}
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="justify-self-end lg:justify-self-start">
                        <AvatarStack
                          names={ctx.peopleNames([p.owner_id])}
                          max={4}
                        />
                      </div>
                      <div className="col-span-2 flex items-center gap-3 lg:col-span-1">
                        <ProgressBar
                          done={done}
                          total={total}
                          label={`Progresso de ${p.name}`}
                        />
                        <span className="w-16 shrink-0 text-right text-xs tabular-nums text-gray-600 dark:text-gray-300">
                          {total ? `${done}/${total}` : 'sem tarefas'}
                        </span>
                      </div>
                      <span
                        className={cn(
                          'hidden text-sm tabular-nums lg:block',
                          pastDue
                            ? 'font-medium text-red-600 dark:text-red-400'
                            : 'text-gray-600 dark:text-gray-300'
                        )}
                      >
                        {formatDay(p.due_date)}
                      </span>
                      <ChevronRight
                        size={18}
                        aria-hidden
                        className="hidden text-gray-400 transition-transform group-hover:translate-x-0.5 lg:block"
                      />
                    </Link>
                  </li>
                )
              })}
            </ul>
            <LoadMore
              hasMore={hasMore}
              loading={loadingMore}
              onClick={loadMore}
            />
          </div>
        )}
      </Panel>

      {creating && (
        <ProjectFormModal
          onClose={() => setCreating(false)}
          onCreated={id => navigate(projectPath(id))}
        />
      )}
    </div>
  )
}
