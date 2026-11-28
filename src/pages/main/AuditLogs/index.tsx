// src/pages/main/AuditLogs/index.tsx
import { useMemo, useState, type ReactNode } from 'react'
import { ChevronDown, ChevronRight, MapPin, X } from 'lucide-react'

import { SelectSearchableCustom } from '@/components/selects/SelectSearchableCustom'
import { ListFooter } from '@/components/ListFooter'
import { ListPage } from '@/components/list/ListPage'
import { DataTable, type DataTableColumn } from '@/components/list/DataTable'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { PersonName } from '@/components/ui/entity-name'
import { StatusBadge } from '@/components/ui/status-badge'
import { STATUS } from '@/constants/statusLabels'

import {
  useAuditLogsList,
  useAuditLogsCount
} from '@/viewModels/AuditLogViewModel'
import type { AuditLogInterface, AuditModule } from '@/interfaces/IAuditLog'
import type { LogActionType } from '@/types/enum'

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

/** What was acted on, as written by the screens that log (`target_type`). */
const TARGET_TYPE_LABELS: Record<string, string> = {
  admin: 'Administrador',
  app_config: 'Configuração da aplicação',
  application: 'Candidatura',
  document: 'Documento',
  driver: 'Motorista',
  mission: 'Missão',
  notification: 'Notificação',
  pricing_profile: 'Perfil de preços',
  pricing_rule: 'Regra de preços',
  ride: 'Corrida',
  topup_request: 'Pedido de carregamento',
  transaction: 'Transacção',
  user: 'Passageiro',
  vehicle: 'Viatura',
  promotion: 'Promoção',
  withdrawal: 'Saque',
  wallet: 'Carteira',
  topup: 'Carregamento',
  department: 'Departamento',
  admin_profile: 'Perfil de administrador',
  work_project: 'Projecto',
  work_task: 'Tarefa'
}

const TARGET_COLLECTION: Record<string, 'users' | 'drivers' | 'admins'> = {
  user: 'users',
  driver: 'drivers',
  admin: 'admins'
}

const columns: DataTableColumn[] = [
  { key: 'date', header: 'Data', width: 'min-w-[9rem]' },
  { key: 'admin', header: 'Administrador', width: 'min-w-[12rem]' },
  { key: 'action', header: 'Acção', width: 'min-w-[8rem]' },
  { key: 'module', header: 'Área', width: 'min-w-[8rem]' },
  { key: 'description', header: 'Descrição', width: 'min-w-[14rem]' },
  { key: 'severity', header: 'Gravidade', width: 'min-w-[7rem]' },
  { key: 'result', header: 'Resultado', width: 'min-w-[7rem]' },
  { key: 'details', header: 'Ver detalhes', srOnly: true, width: 'w-[3rem]' }
]

function DetailTitle({ children }: { children: string }) {
  return (
    <h4 className="text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">
      {children}
    </h4>
  )
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <p>
      <span className="text-gray-500 dark:text-gray-400">{label}:</span> {children}
    </p>
  )
}

function LogRow({
  log,
  isExpanded,
  onToggle
}: {
  log: AuditLogInterface
  isExpanded: boolean
  onToggle: () => void
}) {
  const date = log.created_at
    ? new Date(log.created_at).toLocaleString('pt-AO', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      })
    : '—'
  const changedCount = log.changed_fields?.length ?? 0
  const targetCollection = log.target_type
    ? TARGET_COLLECTION[log.target_type]
    : undefined
  const hasTechnical = !!(
    log.previous_data ||
    log.new_data ||
    log.changed_fields?.length ||
    log.user_agent ||
    log.session_id ||
    log.target_id ||
    log.target_type ||
    log.location?.latitude != null
  )

  return (
    <>
      <tr className="cursor-pointer transition-colors" onClick={onToggle}>
        <td className="px-3 py-3">
          <span className="whitespace-nowrap text-xs">{date}</span>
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
          <StatusBadge domain="auditAction" value={log.action} />
        </td>
        <td className="px-3 py-3">
          <StatusBadge domain="auditModule" value={log.module} />
        </td>
        <td className="px-3 py-3">
          <p className="max-w-xs truncate text-sm" title={log.description}>
            {log.description}
          </p>
        </td>
        <td className="px-3 py-3">
          <StatusBadge domain="auditSeverity" value={log.severity} />
        </td>
        <td className="px-3 py-3">
          <Badge tone={log.success ? 'success' : 'danger'}>
            {log.success ? 'Concluída' : 'Falhou'}
          </Badge>
        </td>
        <td className="px-3 py-3">
          <button
            type="button"
            onClick={e => {
              e.stopPropagation()
              onToggle()
            }}
            aria-expanded={isExpanded}
            aria-label={isExpanded ? 'Esconder detalhes' : 'Ver detalhes'}
            className="rounded p-1 text-gray-500 hover:bg-gray-200/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200 dark:hover:bg-gray-700"
          >
            {isExpanded ? (
              <ChevronDown size={16} aria-hidden="true" />
            ) : (
              <ChevronRight size={16} aria-hidden="true" />
            )}
          </button>
        </td>
      </tr>

      {isExpanded && (
        <tr className="bg-gray-50/80 dark:bg-gray-800/40">
          <td colSpan={columns.length} className="px-6 py-4">
            <div className="grid grid-cols-1 gap-4 text-sm md:grid-cols-3">
              <div className="flex flex-col gap-2">
                <DetailTitle>Contexto</DetailTitle>
                <Line label="Endereço IP">{log.ip_address || '—'}</Line>
                {log.location && (
                  <p className="flex items-center gap-1">
                    <MapPin size={12} className="text-gray-500" aria-hidden="true" />
                    <span>
                      {log.location.city && `${log.location.city}, `}
                      {log.location.country || ''}
                    </span>
                  </p>
                )}
              </div>

              {(log.target_id || log.target_type || log.target_label) && (
                <div className="flex flex-col gap-2">
                  <DetailTitle>Sobre o quê</DetailTitle>
                  {log.target_type && TARGET_TYPE_LABELS[log.target_type] && (
                    <Line label="Tipo">
                      {TARGET_TYPE_LABELS[log.target_type]}
                    </Line>
                  )}
                  <Line label="Nome">
                    {log.target_label ? (
                      log.target_label
                    ) : targetCollection ? (
                      <PersonName collection={targetCollection} id={log.target_id} />
                    ) : (
                      '—'
                    )}
                  </Line>
                </div>
              )}

              {(changedCount > 0 || log.error_message) && (
                <div className="flex flex-col gap-2">
                  <DetailTitle>Resultado</DetailTitle>
                  {changedCount > 0 && (
                    <p>
                      {changedCount === 1
                        ? '1 campo alterado'
                        : `${changedCount} campos alterados`}
                    </p>
                  )}
                  {log.error_message && (
                    <p className="text-red-600 dark:text-red-400">
                      <span className="text-gray-500 dark:text-gray-400">Erro:</span>{' '}
                      {log.error_message}
                    </p>
                  )}
                </div>
              )}
            </div>

            {hasTechnical && (
              <details className="group mt-4 rounded-lg border border-gray-200 dark:border-gray-700">
                <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200 dark:text-gray-200 dark:hover:bg-gray-700/40 [&::-webkit-details-marker]:hidden">
                  <ChevronRight
                    size={16}
                    aria-hidden="true"
                    className="transition-transform group-open:rotate-90"
                  />
                  Ver dados técnicos
                </summary>
                <div className="flex flex-col gap-3 border-t border-gray-200 p-4 text-xs dark:border-gray-700">
                  {log.module && (
                    <Line label="Área (valor técnico)">
                      <span className="font-mono">{log.module}</span>
                    </Line>
                  )}
                  {log.target_type && (
                    <Line label="Tipo (valor técnico)">
                      <span className="font-mono">{log.target_type}</span>
                    </Line>
                  )}
                  {log.location?.latitude != null && (
                    <Line label="Coordenadas">
                      <span className="font-mono">
                        {log.location.latitude.toFixed(4)}, {log.location.longitude?.toFixed(4)}
                      </span>
                    </Line>
                  )}
                  {log.target_id && (
                    <Line label="Identificador do registo">
                      <span className="font-mono">{log.target_id}</span>
                    </Line>
                  )}
                  {log.session_id && (
                    <Line label="Sessão">
                      <span className="font-mono">{log.session_id}</span>
                    </Line>
                  )}
                  {log.user_agent && (
                    <Line label="Dispositivo">
                      <span className="break-all">{log.user_agent}</span>
                    </Line>
                  )}
                  {changedCount > 0 && (
                    <Line label="Campos alterados">
                      <span className="font-mono">{log.changed_fields?.join(', ')}</span>
                    </Line>
                  )}
                  {(log.previous_data || log.new_data) && (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      {log.previous_data && (
                        <div className="flex flex-col">
                          <span className="rounded-t border border-b-0 border-red-100 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600 dark:border-red-900/30 dark:bg-red-900/20 dark:text-red-400">
                            Estado anterior
                          </span>
                          <pre className="max-h-96 flex-1 overflow-auto rounded-b border border-red-100 bg-white p-4 text-xs text-gray-600 dark:border-red-900/30 dark:bg-gray-950 dark:text-gray-300">
                            {JSON.stringify(log.previous_data, null, 2)}
                          </pre>
                        </div>
                      )}
                      {log.new_data && (
                        <div className="flex flex-col">
                          <span className="rounded-t border border-b-0 border-green-100 bg-green-50 px-3 py-1.5 text-xs font-semibold text-green-600 dark:border-green-900/30 dark:bg-green-900/20 dark:text-green-400">
                            Estado actual
                          </span>
                          <pre className="max-h-96 flex-1 overflow-auto rounded-b border border-green-100 bg-white p-4 text-xs text-gray-600 dark:border-green-900/30 dark:bg-gray-950 dark:text-gray-300">
                            {JSON.stringify(log.new_data, null, 2)}
                          </pre>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </details>
            )}
          </td>
        </tr>
      )}
    </>
  )
}

export function AuditLogsPage() {
  const [expandedRow, setExpandedRow] = useState<string | null>(null)

  const [selectedModule, setSelectedModule] = useState<string>('')
  const [selectedAction, setSelectedAction] = useState<string>('')
  const [selectedSeverity, setSelectedSeverity] = useState<string>('')
  // The selects are uncontrolled: a new key makes them forget their choice.
  const [resetKey, setResetKey] = useState(0)

  const filters = useMemo<Partial<AuditLogInterface>>(
    () => ({
      ...(selectedModule ? { module: selectedModule as AuditModule } : {}),
      ...(selectedAction ? { action: selectedAction as LogActionType } : {}),
      ...(selectedSeverity ? { severity: selectedSeverity as AuditLogInterface['severity'] } : {})
    }),
    [selectedModule, selectedAction, selectedSeverity]
  )

  const filterOrUndefined = Object.keys(filters).length > 0 ? filters : undefined
  const list = useAuditLogsList(filterOrUndefined)
  const { data: count } = useAuditLogsCount(filterOrUndefined)
  const logs = list.items
  const isLoading = list.isLoading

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
          <LogRow
            key={log.id}
            log={log}
            isExpanded={expandedRow === log.id}
            onToggle={() =>
              setExpandedRow(expandedRow === log.id ? null : log.id)
            }
          />
        ))}
      </DataTable>
    </ListPage>
  )
}
