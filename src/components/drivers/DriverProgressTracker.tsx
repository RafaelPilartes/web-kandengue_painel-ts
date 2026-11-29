import React from 'react'
import {
  useActiveMissions,
  useMissionsActions
} from '@/viewModels/MissionViewModel'
import { MissionCard } from '../missions/MissionCard'
import { Spinner } from 'phosphor-react'
import { RefreshCw } from 'lucide-react'
import { showToast } from '@/utils/toasts'
import { useAccess } from '@/hooks/useAccess'
import { useConfirm } from '@/hooks/useConfirm'
import { formatKwanza } from '@/utils/number'

interface DriverProgressTrackerProps {
  driver_id: string
  /** Shown in the payment confirmation. */
  driverName?: string
}

export const DriverProgressTracker: React.FC<DriverProgressTrackerProps> = ({
  driver_id,
  driverName
}) => {
  const confirm = useConfirm()
  const { activeMissions, isLoadingActiveMissions } = useActiveMissions()
  const { useDriverProgress, recalculateProgress, payMissionProgress } =
    useMissionsActions()
  // Recalculating needs manage_missions and paying needs manage_wallet; a
  // driver page is open to manage_drivers, which may have neither.
  const { can } = useAccess()

  const {
    data: progressList = [],
    isLoading: isLoadingProgress,
    refetch: refetchProgress
  } = useDriverProgress(driver_id)

  const handleRecalculate = async () => {
    try {
      const result = await recalculateProgress.mutateAsync(driver_id)

      // A API diz o que mudou. "Recalculado com sucesso" a dizer o mesmo
      // quando nada mudou escondia que o botão não tinha nada a corrigir —
      // e escondia também que não há registo de auditoria desta passagem.
      if (result.missions === 0) {
        showToast('info', 'Não há missões activas para recalcular.')
      } else if (result.changed === 0) {
        showToast('info', 'O progresso já estava correcto — nada mudou.')
      } else {
        showToast(
          'success',
          `Progresso recalculado: ${result.changed} de ${result.missions} missões actualizadas.`
        )
      }

      // A contagem pode estar abaixo da real: diz-se, em vez de mostrar um
      // número em que não se pode confiar.
      if (result.truncated) {
        showToast(
          'error',
          'Há demasiadas corridas no ciclo para as ler todas — a contagem pode estar incompleta.'
        )
      }

      refetchProgress()
    } catch (error: any) {
      console.error('Recalculate failure details:', error)
      const msg = error?.message || 'Erro desconhecido'
      showToast('error', `Erro ao recalcular progresso: ${msg}`)
    }
  }

  const handlePay = async (
    driver_id: string,
    mission_id: string,
    type_paid: 'cash' | 'wallet',
    reward: number
  ) => {
    // Money, one click, no way back: the amount and the driver are asked first.
    const confirmed = await confirm({
      title: `Pagar ${formatKwanza(reward)} a ${driverName ?? 'este motorista'}?`,
      description:
        type_paid === 'cash'
          ? 'O bónus da missão fica registado como pago em dinheiro.'
          : 'O bónus da missão é creditado na carteira do motorista.',
      confirmLabel: 'Pagar bónus'
    })
    if (!confirmed) return

    try {
      const result = await payMissionProgress.mutateAsync({
        driver_id,
        mission_id,
        type_paid
      })
      if (result.paid) {
        showToast('success', 'Pagamento registado.')
      } else {
        showToast('info', 'Esta missão já tinha sido paga.')
      }
    } catch (error: any) {
      showToast('error', `Erro ao processar pagamento: ${error.message}`)
    }
  }

  if (isLoadingActiveMissions || isLoadingProgress) {
    return (
      <div className="flex justify-center py-10">
        <Spinner size={32} className="animate-spin text-primary-500" />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex justify-between items-center">
        <h4 className="text-sm font-semibold text-gray-800 dark:text-gray-100">
          Progresso das missões activas
        </h4>
        {can('manage_missions') && (
        <button
          onClick={handleRecalculate}
          disabled={recalculateProgress.isPending}
          className="flex items-center gap-2 text-xs font-medium px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 transition-colors text-gray-700 dark:text-gray-300 disabled:opacity-50"
        >
          <RefreshCw
            size={14}
            className={recalculateProgress.isPending ? 'animate-spin' : ''}
          />
          Recalcular progresso
        </button>
        )}
      </div>

      {activeMissions.length === 0 ? (
        <div className="bg-gray-50 dark:bg-gray-800/50 rounded-xl p-8 text-center border-2 border-dashed border-gray-200 dark:border-gray-700">
          <p className="text-gray-500 dark:text-gray-400">
            Nenhuma missão activa neste momento.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-1 lg:grid-cols-2 gap-4">
          {activeMissions.map(mission => {
            const progress = progressList.find(p => p.mission_id === mission.id)
            const isPaying = 
              payMissionProgress.isPending && 
              payMissionProgress.variables?.mission_id === mission.id
            
            return (
              <MissionCard
                key={mission.id}
                mission={mission}
                progress={progress?.current_count || 0}
                isCompleted={progress?.is_completed || false}
                isPaid={progress?.is_paid || false}
                isPaying={isPaying}
                typePaid={progress?.type_paid}
                onPay={
                  can('manage_wallet')
                    ? type => handlePay(driver_id, mission.id!, type, mission.reward)
                    : undefined
                }
              />
            )
          })}
        </div>
      )}
    </div>
  )
}
