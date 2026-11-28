import { useEffect, useMemo, useState } from 'react'
import { Save, ShieldAlert } from 'lucide-react'
import { useAppConfigViewModel } from '@/viewModels/AppConfigViewModel'
import type { WalletTopupConfigPayload } from '@/core/interfaces/IAdminConfigRepository'
import { showToast } from '@/utils/toasts'
import { useConfirm } from '@/hooks/useConfirm'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/field'
import { SettingsGroup } from '@/components/ui/settings-group'
import { LastChange, SettingsLoading } from './LastChange'

const vazio: WalletTopupConfigPayload = {
  iban: '',
  account_holder: '',
  holder_note: '',
  transfer_reference_hint: '',
  min_amount: 500
}

/**
 * Os dados bancários que o motorista vê ao escolher "Transferência".
 *
 * Vivem em `app_config/wallet_topup` e não no código porque o IBAN e o
 * titular mudam sem relação nenhuma com uma build — corrigir um dígito aqui
 * é imediato, no código esperava pela aprovação de uma loja.
 *
 * A escrita é da API: um dígito errado manda transferências para uma conta
 * que não é nossa, e isso não pode acontecer sem ficar registado quem o fez.
 */
export function WalletTopupSettings() {
  const { walletTopup, isLoadingWalletTopup, saveWalletTopup } =
    useAppConfigViewModel()

  const confirm = useConfirm()
  const [form, setForm] = useState<WalletTopupConfigPayload>(vazio)

  useEffect(() => {
    if (!walletTopup) return
    setForm({
      iban: walletTopup.iban ?? '',
      account_holder: walletTopup.account_holder ?? '',
      holder_note: walletTopup.holder_note ?? '',
      transfer_reference_hint: walletTopup.transfer_reference_hint ?? '',
      min_amount: walletTopup.min_amount ?? 500
    })
  }, [walletTopup])

  const erros = useMemo(() => {
    const lista: string[] = []
    if (!form.iban.trim()) lista.push('O IBAN é obrigatório')
    if (!form.account_holder.trim()) lista.push('O titular é obrigatório')
    if (!Number.isFinite(form.min_amount) || form.min_amount <= 0) {
      lista.push('O valor mínimo tem de ser maior do que zero')
    }
    return lista
  }, [form])

  const ibanMudou =
    !!walletTopup && (walletTopup.iban ?? '') !== form.iban.trim()

  const alterado = useMemo(() => {
    if (!walletTopup) return false
    return (
      (walletTopup.iban ?? '') !== form.iban ||
      (walletTopup.account_holder ?? '') !== form.account_holder ||
      (walletTopup.holder_note ?? '') !== form.holder_note ||
      (walletTopup.transfer_reference_hint ?? '') !==
        form.transfer_reference_hint ||
      (walletTopup.min_amount ?? 0) !== form.min_amount
    )
  }, [walletTopup, form])

  async function handleSave() {
    if (erros.length > 0) return

    // Mudar o IBAN é mudar para onde o dinheiro dos motoristas vai. Mostra-se
    // o antes e o depois, porque é a única forma de apanhar um dígito trocado
    // antes de ele custar dinheiro a alguém.
    if (ibanMudou) {
      const confirmed = await confirm({
        title: 'Mudar o IBAN dos carregamentos?',
        description:
          'É para esta conta que os motoristas vão transferir. Confirme dígito a dígito.',
        confirmLabel: 'Confirmar novo IBAN',
        tone: 'danger',
        children: (
          <dl className="flex flex-col gap-2 text-sm">
            <div>
              <dt className="text-xs text-gray-500 dark:text-gray-400">Antes</dt>
              <dd className="break-all font-mono">{walletTopup?.iban}</dd>
            </div>
            <div>
              <dt className="text-xs text-gray-500 dark:text-gray-400">Depois</dt>
              <dd className="break-all font-mono font-semibold">
                {form.iban.trim()}
              </dd>
            </div>
          </dl>
        )
      })
      if (!confirmed) return
    }

    try {
      const result = await saveWalletTopup.mutateAsync(form)
      if (result.changed) showToast('success', 'Dados bancários guardados.')
      else showToast('info', 'Nada mudou.')
    } catch (error) {
      showToast(
        'error',
        error instanceof Error
          ? error.message
          : 'Não foi possível guardar os dados bancários.'
      )
    }
  }

  if (isLoadingWalletTopup) return <SettingsLoading />

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start gap-3 rounded-md border border-blue-200 bg-blue-50 p-4 dark:border-blue-800/50 dark:bg-blue-900/20">
        <ShieldAlert
          size={18}
          aria-hidden="true"
          className="mt-0.5 shrink-0 text-blue-600 dark:text-blue-400"
        />
        <p className="text-sm text-gray-700 dark:text-gray-200">
          É para esta conta que os motoristas transferem. Um dígito errado no
          IBAN manda o dinheiro para outro sítio: a alteração fica registada com
          o antes e o depois, e com quem a fez.
        </p>
      </div>

      <SettingsGroup
        title="Conta para transferências"
        description='O que o motorista vê ao escolher "Transferência" para carregar a carteira.'
      >
        <FormField
          label="IBAN"
          hint="Tal como se copia do banco. A app mostra-o com um botão de copiar."
          value={form.iban}
          onChange={e => setForm(p => ({ ...p, iban: e.target.value }))}
          className={ibanMudou ? 'border-amber-400 dark:border-amber-600' : ''}
        />
        <FormField
          label="Titular da conta"
          hint="Tal como aparece no banco."
          value={form.account_holder}
          onChange={e => setForm(p => ({ ...p, account_holder: e.target.value }))}
        />
        <FormField
          label="Nota sobre o titular (opcional)"
          hint="Explica ao motorista porque é que o titular não se chama Kandengue."
          value={form.holder_note ?? ''}
          onChange={e => setForm(p => ({ ...p, holder_note: e.target.value }))}
        />
        <FormField
          label="Instrução para a referência (opcional)"
          hint="O que o motorista deve escrever na descrição da transferência."
          value={form.transfer_reference_hint ?? ''}
          onChange={e =>
            setForm(p => ({ ...p, transfer_reference_hint: e.target.value }))
          }
        />
      </SettingsGroup>

      <SettingsGroup
        title="Valor do carregamento"
        description="A app do motorista não deixa pedir um carregamento abaixo deste valor."
      >
        <div className="max-w-sm">
          <FormField
            label="Valor mínimo de carregamento"
            unit="Kz"
            type="number"
            min={1}
            value={form.min_amount}
            onChange={e =>
              setForm(p => ({ ...p, min_amount: Number(e.target.value) }))
            }
          />
        </div>
      </SettingsGroup>

      {erros.length > 0 && (
        <ul
          role="alert"
          className="list-inside list-disc space-y-1 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-800/50 dark:bg-red-900/20 dark:text-red-300"
        >
          {erros.map(e => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <LastChange at={walletTopup?.updated_at} by={walletTopup?.updated_by} />
          {ibanMudou && (
            <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
              O IBAN mudou: vai pedir confirmação.
            </span>
          )}
        </div>
        <Button
          icon={<Save size={16} aria-hidden="true" />}
          onClick={handleSave}
          disabled={!alterado || erros.length > 0}
          loading={saveWalletTopup.isPending}
        >
          Guardar dados bancários
        </Button>
      </div>
    </div>
  )
}
