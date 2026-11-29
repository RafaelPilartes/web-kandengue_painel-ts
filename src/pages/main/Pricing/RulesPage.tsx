import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { DataRow, DataTable, type DataTableColumn } from '@/components/list/DataTable'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/page-header'
import { Panel } from '@/components/ui/panel'
import { useConfirm } from '@/hooks/useConfirm'
import { routsNameMain } from '@/constants/routsName'
import { stackGroupLabel } from '@/constants/pricingLabels'
import { usePricingRulesViewModel } from '@/viewModels/PricingViewModel'
import { showToast } from '@/utils/toasts'
import type { PricingRuleInterface } from '@rafaelpilartes/kandengue-shared/interfaces'
import {
  RuleDetailDrawer,
  conditionsSummary,
  effectAmount,
  scopeSummary
} from './RuleDetailDrawer'

// Regras de acréscimo: condicionais (hora, dia, clima), com âmbito por
// região, tipo de corrida e veículo. Sem veículo aplicam-se a motas e
// carros; uma regra só para motas preenche o campo.

export function PricingRulesPage() {
  const { rules, loading, error, refetch, deleteRule } = usePricingRulesViewModel()
  const confirm = useConfirm()
  const navigate = useNavigate()
  const [openId, setOpenId] = useState<string | null>(null)

  const sorted = useMemo(
    () =>
      [...rules].sort(
        (a, b) => a.stack_group.localeCompare(b.stack_group) || b.priority - a.priority
      ),
    [rules]
  )

  const handleDelete = async (rule: PricingRuleInterface) => {
    const confirmed = await confirm({
      title: `Apagar a regra "${rule.name}"?`,
      description:
        'A regra deixa de somar acréscimo nas cotações novas. Esta acção não se pode desfazer.',
      confirmLabel: 'Apagar regra',
      tone: 'danger'
    })
    if (!confirmed) return
    try {
      await deleteRule.mutateAsync(rule)
      setOpenId(null)
      showToast('success', `Regra "${rule.name}" apagada.`)
    } catch (err) {
      showToast('error', (err as Error).message || 'Não foi possível apagar a regra.')
    }
  }

  const columns: DataTableColumn[] = [
    { key: 'name', header: 'Regra', width: 'min-w-[14rem]', mobile: 'title' },
    { key: 'how', header: 'Quanto soma', width: 'min-w-[10rem]' },
    { key: 'when', header: 'Quando', width: 'min-w-[12rem]' },
    { key: 'scope', header: 'Onde', width: 'min-w-[10rem]' },
    { key: 'state', header: 'Estado', width: 'min-w-[6rem]' }
  ]

  const openRule = sorted.find(r => r.id === openId) ?? null

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader
        title="Regras de acréscimo"
        description="Regras do mesmo grupo não se somam: aplica-se a de maior prioridade. Grupos diferentes somam-se, até ao tecto do perfil."
        breadcrumbs={[
          { label: 'Preços' },
          { label: 'Perfis de preço', to: routsNameMain.pricing.profiles },
          { label: 'Regras de acréscimo' }
        ]}
        backTo={routsNameMain.pricing.profiles}
        backLabel="Perfis de preço"
        actions={
          <Button
            icon={<Plus size={16} aria-hidden="true" />}
            onClick={() => navigate(routsNameMain.pricing.ruleCreate)}
          >
            Criar regra
          </Button>
        }
      />

      <Panel>
        <DataTable
          caption="Regras de acréscimo"
          columns={columns}
          state={{
            isLoading: loading,
            isError: !!error,
            onRetry: () => void refetch(),
            isEmpty: sorted.length === 0
          }}
          empty={{
            title: 'Ainda não há regras de acréscimo',
            description: 'Sem regras, o preço é só o do perfil.'
          }}
        >
          {sorted.map(rule => (
            <DataRow
              key={rule.id}
              onOpen={() => setOpenId(rule.id)}
              label={`Abrir ${rule.name}`}
            >
              <td className="px-3 py-3">
                <div className="text-sm font-semibold text-dark dark:text-light">
                  {rule.name}
                </div>
                <div className="text-xs text-gray-500 dark:text-gray-400">
                  Grupo {stackGroupLabel(rule.stack_group)} · prioridade {rule.priority}
                </div>
              </td>
              <td className="px-3 py-3 font-medium text-dark dark:text-light">
                {effectAmount(rule)}
              </td>
              <td className="px-3 py-3">{conditionsSummary(rule) || '—'}</td>
              <td className="px-3 py-3">{scopeSummary(rule)}</td>
              <td className="px-3 py-3">
                <Badge tone={rule.active ? 'success' : 'warning'}>
                  {rule.active ? 'Activa' : 'Inactiva'}
                </Badge>
              </td>
            </DataRow>
          ))}
        </DataTable>
      </Panel>

      {openRule && (
        <RuleDetailDrawer
          rule={openRule}
          deleting={deleteRule.isPending}
          onDelete={r => void handleDelete(r)}
          onClose={() => setOpenId(null)}
        />
      )}
    </div>
  )
}
