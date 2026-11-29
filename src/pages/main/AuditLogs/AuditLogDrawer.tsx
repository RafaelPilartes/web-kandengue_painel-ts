// src/pages/main/AuditLogs/AuditLogDrawer.tsx
import type { ReactNode } from 'react'
import { ChevronRight, MapPin } from 'lucide-react'

import { AppModal } from '@/components/modal/AppModal'
import { Badge } from '@/components/ui/badge'
import { PersonName } from '@/components/ui/entity-name'
import { StatusBadge } from '@/components/ui/status-badge'
import type { AuditLogInterface } from '@/interfaces/IAuditLog'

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

export function formatLogDate(iso: AuditLogInterface['created_at']) {
  return iso
    ? new Date(iso).toLocaleString('pt-AO', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      })
    : '—'
}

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
      <span className="text-gray-500 dark:text-gray-400">{label}:</span>{' '}
      {children}
    </p>
  )
}

/** Everything the audit row used to expand inline, now in a side drawer. */
export function AuditLogDrawer({
  log,
  onClose
}: {
  log: AuditLogInterface
  onClose: () => void
}) {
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
    <AppModal
      isOpen
      onClose={onClose}
      variant="drawer"
      size="lg"
      title={log.description || 'Registo de auditoria'}
    >
      <div className="flex flex-col gap-5 text-sm">
        <div className="flex flex-col gap-2">
          <DetailTitle>Resumo</DetailTitle>
          <Line label="Data">{formatLogDate(log.created_at)}</Line>
          <Line label="Administrador">
            {log.admin_name}
            {log.admin_email && (
              <span className="text-gray-500 dark:text-gray-400">
                {' '}
                · {log.admin_email}
              </span>
            )}
          </Line>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge domain="auditAction" value={log.action} />
            <StatusBadge domain="auditModule" value={log.module} />
            <StatusBadge domain="auditSeverity" value={log.severity} />
            <Badge tone={log.success ? 'success' : 'danger'}>
              {log.success ? 'Concluída' : 'Falhou'}
            </Badge>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <DetailTitle>Contexto</DetailTitle>
          <Line label="Endereço IP">{log.ip_address || '—'}</Line>
          {(log.location?.city || log.location?.country) && (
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
              <Line label="Tipo">{TARGET_TYPE_LABELS[log.target_type]}</Line>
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
                    {log.location.latitude.toFixed(4)},{' '}
                    {log.location.longitude?.toFixed(4)}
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
                  <span className="font-mono">
                    {log.changed_fields?.join(', ')}
                  </span>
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
      </div>
    </AppModal>
  )
}
