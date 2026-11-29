import React, { useState } from 'react'
import { AppModal } from '@/components/modal/AppModal'
import { Button } from '@/components/ui/button'
import { FormField, SelectField } from '@/components/ui/field'
import { PageHeader } from '@/components/ui/page-header'
import { Panel } from '@/components/ui/panel'
import { EmptyState } from '@/components/ui/empty-state'
import { SettingsGroup } from '@/components/ui/settings-group'
import { useConfirm } from '@/hooks/useConfirm'
import { STATUS } from '@/constants/statusLabels'
import { formatKwanza } from '@/utils/number'
import {
  useMissionsCount,
  useMissionsList,
  useMissionsActions
} from '@/viewModels/MissionViewModel'
import { ListFooter } from '@/components/ListFooter'
import { MissionCard } from '@/components/missions/MissionCard'
import { Plus } from 'lucide-react'
import { Spinner } from 'phosphor-react'
import { MissionEntity } from '@/core/entities/Mission'
import { MissionDetailDrawer } from './MissionDetailDrawer'
import { useToggleMission } from './useToggleMission'
import { showToast } from '@/utils/toasts'
import { deleteField } from 'firebase/firestore'
import type { RideType } from '@rafaelpilartes/kandengue-shared/enums'
import {
  MISSION_SERVICES,
  missionRideTypesWrite,
  readMissionRideTypes
} from '@/helpers/missionRideTypes'

export function MissionsPage() {
  const { createMission, updateMission, deleteMission } =
    useMissionsActions()
  const confirm = useConfirm()
  const { toggleMission, togglingId } = useToggleMission()
  const list = useMissionsList()
  const { data: count } = useMissionsCount()
  const missions = list.items
  const isLoadingMissions = list.isLoading

  const [openId, setOpenId] = useState<string | null>(null)
  const openMission = missions.find(m => m.id === openId) ?? null

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingMission, setEditingMission] = useState<MissionEntity | null>(null)
  
  const [formData, setFormData] = useState({
    type: 'daily' as 'daily' | 'weekly' | 'monthly',
    target: 10,
    reward: 1000,
    is_active: true
  })

  /*
   * The services kept apart from `formData` because they are not a field of
   * the document: `restricted: false` means the document must carry **no**
   * `ride_types` at all, and that is written with `deleteField()`. The
   * decision is in `missionRideTypesWrite`.
   */
  const [restricted, setRestricted] = useState(false)
  const [services, setServices] = useState<RideType[]>([])

  const toggleService = (value: RideType) =>
    setServices(current =>
      current.includes(value)
        ? current.filter(s => s !== value)
        : [...current, value]
    )

  const handleOpenModal = (mission?: MissionEntity) => {
    if (mission) {
      setEditingMission(mission)
      setFormData({
        type: mission.type,
        target: mission.target,
        reward: mission.reward,
        is_active: mission.is_active
      })
      const stored = readMissionRideTypes(mission)
      setRestricted(stored.restricted)
      setServices(stored.selected)
    } else {
      setEditingMission(null)
      setFormData({
        type: 'daily',
        target: 10,
        reward: 1000,
        is_active: true
      })
      // A new mission counts every service until someone says otherwise.
      setRestricted(false)
      setServices([])
    }
    setIsModalOpen(true)
  }

  const handleCloseModal = () => {
    setIsModalOpen(false)
    setEditingMission(null)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const rideTypes = missionRideTypesWrite({ restricted, selected: services })
    if (rideTypes.kind === 'invalid') {
      showToast('error', rideTypes.message)
      return
    }

    try {
      if (editingMission) {
        /*
         * ⚠️ `deleteField()` and **not** `ride_types: undefined`: Firestore is
         * initialised with `ignoreUndefinedProperties: true`, so `undefined`
         * is dropped from the update and a restriction that was there would
         * survive an edit back to "every service".
         */
        await updateMission.mutateAsync({
          id: editingMission.id,
          mission: {
            ...formData,
            ride_types:
              rideTypes.kind === 'all'
                ? (deleteField() as unknown as undefined)
                : rideTypes.ride_types
          }
        })
        showToast('success', 'Missão actualizada.')
      } else {
        // A new mission simply omits the field when it covers everything.
        await createMission.mutateAsync({
          ...formData,
          ...(rideTypes.kind === 'some'
            ? { ride_types: rideTypes.ride_types }
            : {})
        } as any)
        showToast('success', 'Missão criada.')
      }
      handleCloseModal()
    } catch (error) {
      showToast('error', 'Não foi possível guardar a missão. Tente de novo.')
    }
  }

  const handleDelete = async (id: string): Promise<boolean> => {
    const mission = missions.find(m => m.id === id)
    const confirmed = await confirm({
      title: mission
        ? `Eliminar a missão ${STATUS.missionCycle[mission.type]?.label.toLowerCase() ?? ''} de ${mission.target} corridas?`
        : 'Eliminar esta missão?',
      description:
        'A missão deixa de aparecer aos motoristas. Esta acção não se pode desfazer.',
      confirmLabel: 'Eliminar missão',
      tone: 'danger'
    })
    if (!confirmed) return false
    try {
      await deleteMission.mutateAsync(id)
      showToast('success', 'Missão eliminada.')
      return true
    } catch (error) {
      showToast('error', 'Não foi possível eliminar a missão. Tente de novo.')
      return false
    }
  }

  return (
    <div className="flex h-full w-full flex-col gap-6">
      <PageHeader
        title="Missões"
        description="Defina as metas e os bónus que os motoristas ganham ao cumprir corridas."
        breadcrumbs={[{ label: 'Financeiro' }, { label: 'Missões' }]}
        actions={
          <Button
            icon={<Plus size={16} aria-hidden="true" />}
            onClick={() => handleOpenModal()}
          >
            Criar missão
          </Button>
        }
      />

      {isLoadingMissions ? (
        <div className="flex justify-center py-20">
          <Spinner size={48} className="animate-spin text-primary-500" />
        </div>
      ) : list.error ? (
        <Panel>
          <EmptyState
            variant="error"
            title="Não foi possível ler as missões"
            description="Verifique a ligação e tente de novo."
            onRetry={() => void list.refetch()}
          />
        </Panel>
      ) : missions.length === 0 ? (
        <Panel>
          <EmptyState
            title="Ainda não há missões"
            description="Crie uma missão para dar um bónus aos motoristas que cumprirem a meta."
            action={
              <Button
                icon={<Plus size={16} aria-hidden="true" />}
                onClick={() => handleOpenModal()}
              >
                Criar missão
              </Button>
            }
          />
        </Panel>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {missions.map(mission => (
            <MissionCard
              key={mission.id}
              mission={mission}
              isAdmin={true}
              onOpen={m => setOpenId(m.id)}
            />
          ))}
        </div>
      )}

      {!isLoadingMissions && (
        <ListFooter
          count={count}
          searching={false}
          hasMore={!!list.hasNextPage}
          loadingMore={list.isFetchingNextPage}
          onLoadMore={() => list.fetchNextPage()}
        />
      )}

      {openMission && (
        <MissionDetailDrawer
          mission={openMission}
          toggling={togglingId === openMission.id}
          onClose={() => setOpenId(null)}
          onEdit={() => {
            setOpenId(null)
            handleOpenModal(openMission)
          }}
          onToggle={() => void toggleMission(openMission)}
          onDelete={async () => {
            if (await handleDelete(openMission.id)) setOpenId(null)
          }}
        />
      )}

      <AppModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        size="md"
        title={editingMission ? 'Editar missão' : 'Nova missão'}
        footer={
          <>
            <Button variant="secondary" onClick={handleCloseModal}>
              Cancelar
            </Button>
            <Button
              type="submit"
              form="mission-form"
              loading={createMission.isPending || updateMission.isPending}
            >
              {editingMission ? 'Guardar alterações' : 'Criar missão'}
            </Button>
          </>
        }
      >
            <form id="mission-form" onSubmit={handleSubmit} className="flex flex-col gap-5">
              <SettingsGroup
                title="Meta e bónus"
                description="O que o motorista tem de cumprir e o que ganha."
                advanced={{
                  label: 'Avançado',
                  defaultOpen: restricted,
                  children: (
                    <div className="flex flex-col gap-2">
                      <span className="text-sm font-medium text-gray-700 dark:text-gray-200">
                        Serviços que contam
                      </span>

                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          id="ride_types_all"
                          checked={!restricted}
                          onChange={e => setRestricted(!e.target.checked)}
                          className="h-4 w-4 cursor-pointer rounded border-gray-400 text-primary-200 focus:ring-2 focus:ring-primary-200 dark:border-gray-500 dark:bg-baseBgDark"
                        />
                        <label
                          htmlFor="ride_types_all"
                          className="cursor-pointer text-sm text-gray-700 dark:text-gray-300"
                        >
                          Todos os serviços
                        </label>
                      </div>

                      {restricted && (
                        <div className="flex flex-col gap-2 pl-6">
                          {MISSION_SERVICES.map(service => (
                            <div key={service.value} className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                id={`ride_type_${service.value}`}
                                checked={services.includes(service.value)}
                                onChange={() => toggleService(service.value)}
                                className="h-4 w-4 cursor-pointer rounded border-gray-400 text-primary-200 focus:ring-2 focus:ring-primary-200 dark:border-gray-500 dark:bg-baseBgDark"
                              />
                              <label
                                htmlFor={`ride_type_${service.value}`}
                                className="cursor-pointer text-sm text-gray-700 dark:text-gray-300"
                              >
                                {service.label}
                              </label>
                            </div>
                          ))}
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            Uma corrida de um serviço que não esteja marcado não conta
                            para esta missão.
                          </p>
                        </div>
                      )}
                    </div>
                  )
                }}
              >
                <SelectField
                  label="Ciclo da missão"
                  hint="A meta conta de novo no início de cada ciclo."
                  value={formData.type}
                  onChange={e =>
                    setFormData({
                      ...formData,
                      type: e.target.value as 'daily' | 'weekly' | 'monthly'
                    })
                  }
                  options={Object.entries(STATUS.missionCycle).map(
                    ([value, entry]) => ({ value, label: entry.label })
                  )}
                />

                <FormField
                  label="Meta"
                  type="number"
                  unit="corridas"
                  value={formData.target}
                  onChange={e => setFormData({ ...formData, target: Number(e.target.value) })}
                  placeholder="Ex.: 15"
                  min="1"
                  required
                />

                <FormField
                  label="Bónus"
                  type="number"
                  unit="Kz"
                  hint={`Pago ao motorista que cumpra a meta. Actualmente ${formatKwanza(formData.reward)}.`}
                  value={formData.reward}
                  onChange={e => setFormData({ ...formData, reward: Number(e.target.value) })}
                  placeholder="Ex.: 3000"
                  min="0"
                  required
                />

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="is_active"
                    checked={formData.is_active}
                    onChange={e => setFormData({ ...formData, is_active: e.target.checked })}
                    className="h-4 w-4 cursor-pointer rounded border-gray-400 text-primary-200 focus:ring-2 focus:ring-primary-200 dark:border-gray-500 dark:bg-baseBgDark"
                  />
                  <label htmlFor="is_active" className="cursor-pointer text-sm font-medium text-gray-700 dark:text-gray-300">
                    Missão activa
                  </label>
                </div>
              </SettingsGroup>
            </form>
      </AppModal>
    </div>
  )
}
