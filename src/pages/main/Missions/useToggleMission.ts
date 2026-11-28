import { useState } from 'react'
import { useConfirm, type ConfirmOptions } from '@/hooks/useConfirm'
import { STATUS } from '@/constants/statusLabels'
import { showToast } from '@/utils/toasts'
import type { MissionEntity } from '@/core/entities/Mission'
import { useMissionsActions } from '@/viewModels/MissionViewModel'

type ToggleMission = Pick<MissionEntity, 'id' | 'is_active' | 'type' | 'target'>

/** "diária de 10 corridas": how an admin recognises a mission (it has no name). */
export function missionLabel(m: Pick<MissionEntity, 'type' | 'target'>): string {
  const cycle = STATUS.missionCycle[m.type]?.label.toLowerCase() ?? ''
  return `${cycle} de ${m.target} corridas`.trim()
}

/** The question asked before a mission is turned on or off. */
export function toggleMissionConfirm(m: ToggleMission): ConfirmOptions {
  const label = missionLabel(m)
  return m.is_active
    ? {
        title: `Desactivar a missão ${label}?`,
        description:
          'Os motoristas deixam de a ver e de acumular progresso, e deixa de haver bónus a pagar por ela.',
        confirmLabel: 'Desactivar missão',
        tone: 'danger'
      }
    : {
        title: `Activar a missão ${label}?`,
        description:
          'Os motoristas passam a vê-la e a acumular progresso, e o bónus passa a ser pago a quem a cumprir.',
        confirmLabel: 'Activar missão'
      }
}

/** Activates or deactivates a mission after asking; the payload is unchanged. */
export function useToggleMission() {
  const confirm = useConfirm()
  const { updateMission } = useMissionsActions()
  const [togglingId, setTogglingId] = useState<string | null>(null)

  const toggleMission = async (mission: ToggleMission) => {
    if (togglingId) return
    const confirmed = await confirm(toggleMissionConfirm(mission))
    if (!confirmed) return
    setTogglingId(mission.id)
    try {
      await updateMission.mutateAsync({
        id: mission.id,
        mission: { is_active: !mission.is_active }
      })
      showToast(
        'success',
        mission.is_active ? 'Missão desactivada.' : 'Missão activada.'
      )
    } catch {
      showToast(
        'error',
        'Não foi possível alterar o estado da missão. Tente de novo.'
      )
    } finally {
      setTogglingId(null)
    }
  }

  return { toggleMission, togglingId }
}
