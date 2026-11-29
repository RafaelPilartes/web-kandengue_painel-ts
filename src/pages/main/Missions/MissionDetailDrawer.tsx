import { Trash2 } from 'lucide-react'
import { AppModal } from '@/components/modal/AppModal'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/ui/status-badge'
import type { MissionEntity } from '@/core/entities/Mission'
import { missionServicesSummary } from '@/helpers/missionRideTypes'
import { formatKwanza } from '@/utils/number'
import { missionLabel } from './useToggleMission'

const formatWhen = (d?: Date | null) =>
  d
    ? new Intl.DateTimeFormat('pt-AO', {
        dateStyle: 'short',
        timeStyle: 'short',
        timeZone: 'Africa/Luanda'
      }).format(d)
    : '—'

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-gray-100 py-3 last:border-0 dark:border-gray-700">
      <dt className="text-sm text-gray-500 dark:text-gray-400">{label}</dt>
      <dd className="text-right text-sm font-medium text-gray-800 dark:text-gray-100">
        {children}
      </dd>
    </div>
  )
}

/** Read-only detail of a mission; edit, toggle and delete live in the footer. */
export function MissionDetailDrawer({
  mission,
  toggling,
  onClose,
  onEdit,
  onToggle,
  onDelete
}: {
  mission: MissionEntity
  toggling: boolean
  onClose: () => void
  onEdit: () => void
  onToggle: () => void
  onDelete: () => void | Promise<void>
}) {
  return (
    <AppModal
      isOpen
      onClose={onClose}
      variant="drawer"
      size="md"
      title={`Missão ${missionLabel(mission)}`}
      footer={
        <>
          <Button
            variant="danger"
            icon={<Trash2 size={14} aria-hidden="true" />}
            onClick={() => void onDelete()}
            className="mr-auto"
          >
            Eliminar
          </Button>
          <Button
            variant="secondary"
            onClick={onToggle}
            loading={toggling}
            disabled={toggling}
          >
            {mission.is_active ? 'Desactivar' : 'Activar'}
          </Button>
          <Button onClick={onEdit}>Editar</Button>
        </>
      }
    >
      <dl className="flex flex-col">
        <Row label="Ciclo">
          <StatusBadge domain="missionCycle" value={mission.type} />
        </Row>
        <Row label="Meta">
          {mission.target} {mission.target === 1 ? 'corrida' : 'corridas'}
        </Row>
        <Row label="Bónus">{formatKwanza(mission.reward)}</Row>
        <Row label="Serviços que contam">{missionServicesSummary(mission)}</Row>
        <Row label="Estado">
          <StatusBadge
            domain="promotion"
            value={mission.is_active ? 'active' : 'inactive'}
          />
        </Row>
        <Row label="Criada em">{formatWhen(mission.created_at)}</Row>
        <Row label="Actualizada em">{formatWhen(mission.updated_at)}</Row>
      </dl>
    </AppModal>
  )
}
