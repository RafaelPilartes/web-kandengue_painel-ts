import { useParams } from 'react-router-dom'
import { DollarSign } from 'lucide-react'
import { routsNameMain } from '@/constants/routsName'
import {
  useWithdrawalDetailViewModel,
  useWithdrawalsActions
} from '@/viewModels/WithdrawalViewModel'
import { formatKwanza } from '@/utils/number'
import { formatDateTimePtAo } from '@/utils/formatDateTime'
import { showToast } from '@/utils/toasts'
import { useConfirm } from '@/hooks/useConfirm'
import { CopyIdButton } from '@/components/CopyIdButton'
import { PersonName } from '@/components/ui/entity-name'
import { DetailPage } from '@/components/ui/detail-page'
import { Section } from '@/components/ui/panel'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/ui/status-badge'
import { DataTable, type DataTableColumn } from '@/components/list/DataTable'
import { ReviewDecisionBar } from '@/components/review/ReviewDecisionBar'
import { WITHDRAWAL_REJECTION_PRESETS } from '@/constants/reviewReasons'

const earningColumns: DataTableColumn[] = [
  { key: 'ride', header: 'Corrida', width: 'min-w-[6rem]' },
  { key: 'promotion', header: 'Promoção', width: 'min-w-[6rem]' },
  { key: 'type', header: 'Tipo de recompensa', width: 'min-w-[8rem]' },
  { key: 'amount', header: 'Valor', width: 'min-w-[7rem]' },
  { key: 'status', header: 'Estado', width: 'min-w-[8rem]' },
  { key: 'created', header: 'Criado em', width: 'min-w-[10rem]' }
]

function failureMessage(action: string, err: unknown) {
  const reason = err instanceof Error && err.message ? `: ${err.message}` : ''
  return `Não foi possível ${action} o saque${reason}. Tente outra vez.`
}

export function WithdrawalDetailsPage() {
  const { withdrawalId } = useParams<{ withdrawalId: string }>()
  const confirm = useConfirm()

  const { withdrawal, earnings, isLoading, error, refetch } =
    useWithdrawalDetailViewModel(withdrawalId)
  const { approve, reject, markAsPaid } = useWithdrawalsActions()
  const submitting =
    approve.isPending || reject.isPending || markAsPaid.isPending

  const handleApprove = async () => {
    if (!withdrawal) return
    const amount = formatKwanza(withdrawal.total_amount)

    try {
      const result = await approve.mutateAsync(withdrawal.id)
      if (result.changed) {
        showToast('success', `Saque de ${amount} aprovado.`)
      } else {
        // The API is idempotent: repeating changes nothing, another admin
        // already approved this withdrawal in the meantime.
        showToast('info', 'Este saque já tinha sido aprovado.')
      }
    } catch (err) {
      showToast('error', failureMessage('aprovar', err))
    }
  }

  const handleReject = async (reason: string) => {
    if (!withdrawal) return

    try {
      const outcome = await reject.mutateAsync({
        id: withdrawal.id,
        reason
      })
      if (outcome.changed) {
        showToast(
          'success',
          `Saque rejeitado. ${outcome.revertedEarnings} ganhos voltaram a pendente.`
        )
      } else {
        // The API is idempotent: another admin already rejected it.
        showToast('info', 'Este saque já tinha sido rejeitado.')
      }
    } catch (err) {
      showToast('error', failureMessage('rejeitar', err))
    }
  }

  const handleMarkAsPaid = async () => {
    if (!withdrawal) return
    const amount = formatKwanza(withdrawal.total_amount)
    const confirmed = await confirm({
      title: `Marcar o saque de ${amount} como pago?`,
      description:
        'Confirme que o pagamento já foi efectuado ao titular da conta.',
      confirmLabel: 'Marcar como pago'
    })
    if (!confirmed) return

    try {
      const outcome = await markAsPaid.mutateAsync(withdrawal.id)
      if (outcome.changed) {
        showToast(
          'success',
          `Saque marcado como pago. ${outcome.paidEarnings} ganhos pagos.`
        )
      } else {
        // The API is idempotent: another admin already marked it as paid.
        showToast('info', 'Este saque já tinha sido marcado como pago.')
      }
    } catch (err) {
      showToast('error', failureMessage('marcar como pago', err))
    }
  }

  const canApprove = withdrawal?.status === 'pending'
  const canReject =
    !!withdrawal && ['pending', 'approved'].includes(withdrawal.status)
  // The API only pays an `approved` withdrawal: paying straight from `pending`
  // would skip the approval step and the segregation of duties it gives.
  const canPay = withdrawal?.status === 'approved'

  return (
    <DetailPage
      title="Saque de referência"
      backTo={routsNameMain.referral.withdrawals.index}
      backLabel="Saques de referência"
      breadcrumbs={[
        { label: 'Referência' },
        { label: 'Saques', to: routsNameMain.referral.withdrawals.index },
        { label: 'Detalhe do saque' }
      ]}
      status={
        withdrawal && <StatusBadge domain="withdrawal" value={withdrawal.status} />
      }
      meta={withdrawal && `Pedido em ${formatDateTimePtAo(withdrawal.created_at)}`}
      loading={isLoading}
      loadingLabel="A carregar o saque…"
      error={error ? { onRetry: () => void refetch() } : undefined}
      notFound={!isLoading && !withdrawal}
      notFoundTitle="Saque não encontrado"
    >
      {withdrawal && (
        <>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Section title="Resumo">
              <p className="text-3xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                {formatKwanza(withdrawal.total_amount)}
              </p>
              <dl className="flex flex-col gap-1 text-sm text-gray-600 dark:text-gray-300">
                <div>
                  Pedido em {formatDateTimePtAo(withdrawal.created_at)}
                </div>
                {withdrawal.reviewed_at && (
                  <div>Revisto em {formatDateTimePtAo(withdrawal.reviewed_at)}</div>
                )}
                {withdrawal.paid_at && (
                  <div>Pago em {formatDateTimePtAo(withdrawal.paid_at)}</div>
                )}
              </dl>
              {withdrawal.admin_notes && (
                <div className="rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-900/30 dark:text-red-200">
                  <p className="font-semibold">Motivo da rejeição</p>
                  <p>{withdrawal.admin_notes}</p>
                </div>
              )}
            </Section>

            <Section title="Dados bancários">
              <dl className="flex flex-col gap-3 text-sm">
                <Item label="Banco">{withdrawal.payment_details.bank_name}</Item>
                <Item label="Número da conta">
                  <span className="font-mono">
                    {withdrawal.payment_details.account_number}
                  </span>
                </Item>
                <Item label="Titular">
                  {withdrawal.payment_details.account_holder}
                </Item>
                <Item label="Utilizador">
                  <PersonName collections={['users', 'drivers']} id={withdrawal.user_id} showId />
                </Item>
              </dl>
            </Section>

            <Section
              title="Decisão"
              description={
                withdrawal.status === 'pending'
                  ? 'Aprove o saque antes de o marcar como pago.'
                  : undefined
              }
            >
              <div className="flex flex-wrap items-center gap-2">
                {(canApprove || canReject) && (
                  <ReviewDecisionBar
                    decision={{
                      approveLabel: 'Aprovar saque',
                      rejectLabel: 'Rejeitar saque',
                      approveConfirm: {
                        title: `Aprovar o saque de ${formatKwanza(withdrawal.total_amount)} para ${withdrawal.payment_details.account_holder}?`,
                        description:
                          'Depois de aprovado, o saque fica pronto para ser pago ao titular da conta.'
                      },
                      approveDisabled: !canApprove,
                      rejectConfirm: {
                        title: `Rejeitar o saque de ${formatKwanza(withdrawal.total_amount)}?`,
                        description: 'Os ganhos incluídos voltam a “pendente”.'
                      },
                      reasonHint:
                        'Fica no registo do painel; o utilizador não o vê na app.',
                      presets: WITHDRAWAL_REJECTION_PRESETS,
                      onApprove: handleApprove,
                      onReject: handleReject,
                      isPending: submitting
                    }}
                  />
                )}
                <Button
                  variant="secondary"
                  icon={<DollarSign size={16} aria-hidden="true" />}
                  disabled={!canPay || submitting}
                  onClick={() => void handleMarkAsPaid()}
                >
                  Marcar como pago
                </Button>
              </div>
            </Section>
          </div>

          <Section>
            <h2 className="text-lg font-semibold text-dark dark:text-light">
              Ganhos incluídos ({earnings.length})
            </h2>
            <DataTable
              columns={earningColumns}
              caption="Ganhos incluídos neste saque"
              state={{
                isLoading: false,
                isError: false,
                isEmpty: earnings.length === 0
              }}
              empty={{ title: 'Este saque não tem ganhos associados' }}
            >
              {earnings.map(e => (
                <tr key={e.id} className="transition-colors">
                  <td className="px-3 py-3">
                    <CopyIdButton value={e.ride_id} label="ID da corrida" />
                  </td>
                  <td className="px-3 py-3">
                    <CopyIdButton value={e.promotion_id} label="ID da promoção" />
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge domain="rewardType" value={e.reward_type} />
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap font-semibold">
                    {formatKwanza(e.reward_amount)}
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge domain="referralEarning" value={e.status} />
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap text-xs">
                    {formatDateTimePtAo(e.created_at)}
                  </td>
                </tr>
              ))}
            </DataTable>
          </Section>
        </>
      )}
    </DetailPage>
  )
}

function Item({
  label,
  children
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div>
      <dt className="text-gray-500 dark:text-gray-400">{label}</dt>
      <dd className="font-semibold text-dark dark:text-light">{children || '—'}</dd>
    </div>
  )
}
