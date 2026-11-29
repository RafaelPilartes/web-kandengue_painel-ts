// src/pages/main/AuditLogs/index.tsx
import { useMemo, useState } from 'react'
import { X } from 'lucide-react'

import { SelectSearchableCustom } from '@/components/selects/SelectSearchableCustom'
import { ListFooter } from '@/components/ListFooter'
import { ListPage } from '@/components/list/ListPage'
import {
  DataRow,
  DataTable,
  type DataTableColumn
} from '@/components/list/DataTable'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/ui/status-badge'
import { STATUS } from '@/constants/statusLabels'

import {
  useAuditLogsList,
  useAuditLogsCount
} from '@/viewModels/AuditLogViewModel'
import type { AuditLogInterface, AuditModule } from '@/interfaces/IAuditLog'
import type { LogActionType } from '@/types/enum'

import { AuditLogDrawer, formatLogDate } from './AuditLogDrawer'

/** The filters offer the same values as before; only the labels come from the shared map. */
const MODULE_FILTER_VALUES: AuditModule[] = [
  'auth',
  'passengers',
  'drivers',
  'admins',
  'applications',
  'rides',
  'wallet',
  'topup_requests',
  'missions',
  'notifications',
  'settings',
  'system'
]
const ACTION_FILTER_VALUES: LogActionType[] = [
  'login',
  'logout',
  'create',
  'read',
  'update',
  'delete',
  'access',
  'error'
]
const SEVERITY_FILTER_VALUES = ['info', 'warning', 'critical'] as const

const moduleOptions = [
  { value: '', label: 'Todos' },
  ...MODULE_FILTER_VALUES.map(value => ({
    value,
    label: STATUS.auditModule[value].label
  }))
]
const actionOptions = [
  { value: '', label: 'Todas' },
  ...ACTION_FILTER_VALUES.map(value => ({
    value,
    label: STATUS.auditAction[value].label
  }))
]
const severityOptions = [
  { value: '', label: 'Todas' },
  ...SEVERITY_FILTER_VALUES.map(value => ({
    value,
    label: STATUS.auditSeverity[value].label
  }))
]

const columns: DataTableColumn[] = [
  { key: 'date', header: 'Data', width: 'min-w-[9rem]', mobile: 'meta' },
  {
    key: 'admin',
    header: 'Administrador',
    width: 'min-w-[12rem]',
    mobile: 'title'
  },
  { key: 'action', header: 'Acção', width: 'min-w-[9rem]' },
  { key: 'severity', header: 'Gravidade', width: 'min-w-[7rem]' },
  { key: 'result', header: 'Resultado', width: 'min-w-[7rem]' }
]

function LogRow({
  log,
  onOpen
}: {
  log: AuditLogInterface
  onOpen: () => void
}) {
  return (
    <DataRow
      onOpen={onOpen}
      label={`Abrir o registo de ${log.admin_name ?? 'administrador'}`}
    >
      <td className="px-3 py-3">
        <span className="whitespace-nowrap text-xs">
          {formatLogDate(log.created_at)}
        </span>
      </td>
      <td className="px-3 py-3">
        <div className="flex flex-col">
          <span className="text-sm font-medium text-dark dark:text-light">
            {log.admin_name}
          </span>
          <span className="text-xs text-gray-500 dark:text-gray-400">
            {log.admin_email}
          </span>
        </div>
      </td>
      <td className="px-3 py-3">
        <div className="flex flex-col items-start gap-1">
          <StatusBadge domain="auditAction" value={log.action} />
          <span className="text-xs text-gray-500 dark:text-gray-400">
            {STATUS.auditModule[log.module]?.label ?? ''}
          </span>
        </div>
      </td>
      <td className="px-3 py-3">
        <StatusBadge domain="auditSeverity" value={log.severity} />
      </td>
      <td className="px-3 py-3">
        <Badge tone={log.success ? 'success' : 'danger'}>
          {log.success ? 'Concluída' : 'Falhou'}
        </Badge>
      </td>
    </DataRow>
  )
}

export function AuditLogsPage() {
  const [openLogId, setOpenLogId] = useState<string | null>(null)

  const [selectedModule, setSelectedModule] = useState<string>('')
  const [selectedAction, setSelectedAction] = useState<string>('')
  const [selectedSeverity, setSelectedSeverity] = useState<string>('')
  // The selects are uncontrolled: a new key makes them forget their choice.
  const [resetKey, setResetKey] = useState(0)

  const filters = useMemo<Partial<AuditLogInterface>>(
    () => ({
      ...(selectedModule ? { module: selectedModule as AuditModule } : {}),
      ...(selectedAction ? { action: selectedAction as LogActionType } : {}),
      ...(selectedSeverity
        ? { severity: selectedSeverity as AuditLogInterface['severity'] }
        : {})
    }),
    [selectedModule, selectedAction, selectedSeverity]
  )

  const filterOrUndefined =
    Object.keys(filters).length > 0 ? filters : undefined
  const list = useAuditLogsList(filterOrUndefined)
  const { data: count } = useAuditLogsCount(filterOrUndefined)
  const logs = list.items
  const isLoading = list.isLoading
  const openLog = logs.find(l => l.id === openLogId)

  return (
    <ListPage
      header={{
        title: 'Registo de auditoria',
        description:
          'Veja quem fez o quê no painel: cada alteração fica registada com o administrador, a data e o resultado.',
        breadcrumbs: [{ label: 'Auditoria' }]
      }}
      filters={
        <>
          <div className="w-full min-w-[12rem] max-w-[14rem]">
            <SelectSearchableCustom
              key={`module-${resetKey}`}
              name="module"
              label="Área"
              options={moduleOptions}
              onOptionChange={e => setSelectedModule(e || '')}
            />
          </div>
          <div className="w-full min-w-[12rem] max-w-[14rem]">
            <SelectSearchableCustom
              key={`action-${resetKey}`}
              name="action"
              label="Acção"
              options={actionOptions}
              onOptionChange={e => setSelectedAction(e || '')}
            />
          </div>
          <div className="w-full min-w-[12rem] max-w-[14rem]">
            <SelectSearchableCustom
              key={`severity-${resetKey}`}
              name="severity"
              label="Gravidade"
              options={severityOptions}
              onOptionChange={e => setSelectedSeverity(e || '')}
            />
          </div>
          {filterOrUndefined && (
            <Button
              variant="secondary"
              icon={<X size={14} aria-hidden="true" />}
              onClick={() => {
                setSelectedModule('')
                setSelectedAction('')
                setSelectedSeverity('')
                setResetKey(k => k + 1)
              }}
            >
              Limpar filtros
            </Button>
          )}
        </>
      }
      footer={
        <ListFooter
          count={count}
          searching={false}
          hasMore={!!list.hasNextPage}
          loadingMore={list.isFetchingNextPage}
          onLoadMore={() => list.fetchNextPage()}
        />
      }
    >
      <DataTable
        columns={columns}
        caption="Registo de actividade dos administradores"
        state={{
          isLoading,
          isError: !!list.error,
          onRetry: () => void list.refetch(),
          isEmpty: logs.length === 0
        }}
        empty={
          filterOrUndefined
            ? {
                title: 'Nenhum registo corresponde aos filtros',
                description: 'Experimente outra área, acção ou gravidade.',
                filtered: true
              }
            : {
                title: 'Ainda não há registos de auditoria',
                description: 'As acções dos administradores aparecem aqui.'
              }
        }
      >
        {logs.map(log => (
          <LogRow key={log.id} log={log} onOpen={() => setOpenLogId(log.id)} />
        ))}
      </DataTable>
      {openLog && (
        <AuditLogDrawer log={openLog} onClose={() => setOpenLogId(null)} />
      )}
    </ListPage>
  )
}
