import React from 'react'
import { MissionEntity } from '@/core/entities/Mission'
import { Bike, Target, Trophy, CheckCircle2 } from 'lucide-react'
import { Spinner } from 'phosphor-react'
import { formatKwanza } from '@/utils/number'
import { StatusBadge } from '@/components/ui/status-badge'
import { missionServicesSummary } from '@/helpers/missionRideTypes'

interface MissionCardProps {
  mission: MissionEntity
  progress?: number
  isCompleted?: boolean
  isAdmin?: boolean
  isPaid?: boolean
  isPaying?: boolean
  typePaid?: 'cash' | 'wallet'
  /** Admin mode: the whole card is a button that opens the mission's detail. */
  onOpen?: (mission: MissionEntity) => void
  onPay?: (type: 'cash' | 'wallet') => void
}

export const MissionCard: React.FC<MissionCardProps> = ({
  mission,
  progress = 0,
  isCompleted = false,
  isAdmin = false,
  isPaid = false,
  isPaying = false,
  typePaid,
  onOpen,
  onPay
}) => {
  const percentage = Math.min(
    Math.round((progress / mission.target) * 100),
    100
  )

  if (isAdmin) {
    return (
      <button
        type="button"
        onClick={() => onOpen?.(mission)}
        aria-label={`Abrir a missão de ${mission.target} ${mission.target === 1 ? 'corrida' : 'corridas'}, bónus de ${formatKwanza(mission.reward)}`}
        className="flex w-full flex-col gap-3 rounded-md border border-gray-200 bg-light p-4 text-left transition-colors hover:border-primary-300 hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-500 dark:border-gray-700 dark:bg-dark dark:hover:bg-gray-800"
      >
        <div className="flex items-center justify-between gap-2">
          <StatusBadge domain="missionCycle" value={mission.type} />
          <StatusBadge
            domain="promotion"
            value={mission.is_active ? 'active' : 'inactive'}
          />
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <span className="flex items-center gap-2 text-base font-bold text-gray-800 dark:text-white">
            <Target size={16} className="shrink-0 text-primary-500" aria-hidden="true" />
            {mission.target} {mission.target === 1 ? 'corrida' : 'corridas'}
          </span>
          <span className="text-lg font-black text-primary-600 dark:text-primary-400">
            {formatKwanza(mission.reward)}
            <span className="ml-1 text-xs font-medium text-gray-500">de bónus</span>
          </span>
        </div>
        {/* Always shown, even for "Todos os serviços": see the note below. */}
        <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
          <Bike size={14} className="shrink-0" aria-hidden="true" />
          <span className="truncate">{missionServicesSummary(mission)}</span>
        </div>
      </button>
    )
  }

  return (
    <div className="relative flex flex-col gap-4 overflow-hidden rounded-md border border-gray-200 bg-light p-5 dark:border-gray-700 dark:bg-dark">
      {isCompleted && (
        <div className="absolute top-0 right-0 bg-green-500 text-white px-3 py-1 text-xs font-semibold rounded-bl-lg flex items-center gap-1">
          <CheckCircle2 size={12} /> Concluída
        </div>
      )}

      <div className="flex justify-between items-start mt-2">
        <div className="flex flex-col gap-1">
          <StatusBadge domain="missionCycle" value={mission.type} className="w-fit" />
          <h4 className="text-lg font-bold text-gray-800 dark:text-white mt-1 flex items-center gap-2">
            <Target size={18} className="text-primary-500" />
            Meta: {mission.target} {mission.target === 1 ? 'corrida' : 'corridas'}
          </h4>
        </div>
        <div className="bg-yellow-50 dark:bg-yellow-900/20 p-2 rounded-lg text-yellow-600 dark:text-yellow-400">
          <Trophy size={24} />
        </div>
      </div>

      <div className="flex flex-col text-2xl font-black text-primary-600 dark:text-primary-400">
        {formatKwanza(mission.reward)}
        <span className="text-xs font-medium text-gray-500">de bónus</span>
      </div>

      {/*
        Always shown, including "Todos os serviços": a mission that restricts
        the services looks exactly like one that does not, and a driver asking
        why a ride did not count has nowhere to read the answer. The absence of
        a line would be the restriction's only sign.
      */}
      <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
        <Bike size={14} className="shrink-0" />
        <span>{missionServicesSummary(mission)}</span>
      </div>

      {!isAdmin && (
        <div className="flex flex-col gap-2 mt-2">
          <div className="flex justify-between text-xs font-medium text-gray-500 dark:text-gray-400">
            <span>
              Progresso: {progress} de {mission.target} corridas
            </span>
            <span>{percentage}%</span>
          </div>
          <div className="w-full h-2 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-500 rounded-full ${isCompleted ? 'bg-green-500' : 'bg-primary-500'}`}
              style={{ width: `${percentage}%` }}
            />
          </div>
        </div>
      )}

      {/* No `onPay`: the admin's department cannot pay bonuses, so no buttons. */}
      {isCompleted && !isPaid && onPay && (
        <div className="flex flex-col gap-2 mt-2 p-3 bg-primary-50 dark:bg-primary-900/10 rounded-lg border border-primary-100 dark:border-primary-900/30">
          <p className="text-xs font-semibold text-primary-700 dark:text-primary-300 flex items-center gap-1">
            <Trophy size={14} /> Missão cumprida. Escolha como pagar:
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => onPay?.('cash')}
              disabled={isPaying}
              className="flex-1 flex items-center justify-center gap-2 text-[11px] font-bold py-2 rounded-lg bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors shadow-sm disabled:opacity-50"
            >
              {isPaying ? <Spinner size={14} className="animate-spin" /> : 'Pagar em dinheiro'}
            </button>
            <button
              onClick={() => onPay?.('wallet')}
              disabled={isPaying}
              className="flex-1 flex items-center justify-center gap-2 text-[11px] font-bold py-2 rounded-lg bg-primary-600 text-white hover:bg-primary-700 transition-colors shadow-sm disabled:opacity-50"
            >
              {isPaying ? <Spinner size={14} className="animate-spin" /> : 'Pagar na carteira'}
            </button>
          </div>
        </div>
      )}

      {isPaid && (
        <div className="flex items-center gap-2 mt-2 px-3 py-2 bg-green-50 dark:bg-green-900/10 rounded-lg border border-green-100 dark:border-green-900/30 text-green-700 dark:text-green-400">
          <CheckCircle2 size={16} />
          <span className="text-xs font-semibold">
            Pago {typePaid === 'wallet' ? 'na carteira' : 'em dinheiro'}
          </span>
        </div>
      )}

    </div>
  )
}
