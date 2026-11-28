import { AlertTriangle, Globe2, Info, ShieldCheck, ShieldOff } from 'lucide-react'
import { Spinner } from 'phosphor-react'
import { useConfirm } from '@/hooks/useConfirm'
import { SettingsGroup } from '@/components/ui/settings-group'
import { useRegionsSettingsViewModel } from '@/viewModels/RegionsSettingsViewModel'
import { showToast } from '@/utils/toasts'
import { LastChange } from './LastChange'

/**
 * The region check's switch — the brake described in the handoff of
 * 2026-10-24.
 *
 * ⚠️ **It is a brake, not a feature flag.** On is the normal state and the
 * default: an absent document means on, and so does a failed read. Off exists
 * for one situation — the check refusing rides it should not — and it stops
 * the refusals within the API's 5-minute cache, with no deploy.
 */
export function RegionsSettings() {
  const { settings, enabled, exists, isLoading, setEnabled, isSubmitting } =
    useRegionsSettingsViewModel()
  const confirm = useConfirm()

  const apply = async (next: boolean) => {
    try {
      await setEnabled(next)
      showToast(
        'success',
        next
          ? 'Verificação de região ligada.'
          : 'Verificação de região desligada. As recusas param em até 5 minutos.'
      )
    } catch (err) {
      showToast('error', (err as Error).message || 'Não foi possível guardar.')
    }
  }

  // Turning it **off** asks; turning it back on does not. Only one of the two
  // directions lets rides through unchecked.
  const handleToggle = async (next: boolean) => {
    if (next) {
      void apply(true)
      return
    }
    const confirmed = await confirm({
      title: 'Desligar a verificação de região?',
      description:
        'Até 5 minutos depois de guardar, nenhuma corrida é recusada por causa da província, em todo o país e não só onde houver um problema.',
      confirmLabel: 'Desligar verificação',
      tone: 'danger',
      children: (
        <div className="flex flex-col gap-3 text-sm text-gray-700 dark:text-gray-200">
          <p>
            Isto existe para uma situação: a verificação está a recusar corridas
            que devia aceitar. Não é a forma de abrir uma província nova: para
            isso activa-se o perfil de preço dessa província em{' '}
            <strong>Preços → Perfis</strong>.
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            A alteração fica registada com o seu nome na auditoria.
          </p>
        </div>
      )
    })
    if (confirmed) void apply(false)
  }

  return (
    <div className="flex flex-col gap-6">
      <SettingsGroup
        title="Verificação de região"
        description="Decide se a Kandengue recusa corridas fora das províncias onde opera."
      >
        <div className="flex items-start gap-2 rounded-md border border-blue-200 bg-blue-50 p-4 dark:border-blue-800/50 dark:bg-blue-900/20">
          <Info
            size={16}
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-blue-600 dark:text-blue-400"
          />
          <div className="flex flex-col gap-1 text-sm text-gray-700 dark:text-gray-200">
            <p>
              <strong>Ligada</strong> (o normal): antes de calcular o preço e de
              criar uma corrida, o servidor descobre a província da recolha e
              recusa se ali não houver nenhum serviço activo. Recusa também
              quando o destino fica fora da área de operação da recolha.
            </p>
            <p>
              <strong>Desligada</strong>: nenhuma corrida é recusada por causa
              da região, em qualquer província do país. Os preços continuam a
              vir da província que o servidor conseguir identificar.
            </p>
          </div>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-6">
            <Spinner size={24} className="animate-spin text-primary-200" />
          </div>
        ) : (
          <>
            <div className="flex flex-row items-center justify-between gap-4">
              <div className="flex min-w-0 flex-row items-start gap-3">
                <div
                  className={`shrink-0 rounded-lg p-2 ${
                    enabled
                      ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300'
                      : 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'
                  }`}
                >
                  {enabled ? (
                    <ShieldCheck size={20} aria-hidden="true" />
                  ) : (
                    <ShieldOff size={20} aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-dark dark:text-light">
                    {enabled
                      ? 'Ligada: as corridas fora das províncias servidas são recusadas'
                      : 'Desligada: nenhuma corrida é recusada por causa da região'}
                  </p>
                  <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                    Uma alteração chega ao servidor em{' '}
                    <strong>até 5 minutos</strong>, sem instalar nem reiniciar
                    nada.
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={enabled}
                aria-label="Verificação de região"
                disabled={isSubmitting}
                onClick={() => void handleToggle(!enabled)}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200 focus-visible:ring-offset-2 disabled:opacity-50 ${
                  enabled ? 'bg-green-600' : 'bg-red-500 dark:bg-red-600'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                    enabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {!enabled && (
              <div className="flex flex-row items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 dark:border-red-800/50 dark:bg-red-900/20">
                <AlertTriangle
                  size={15}
                  aria-hidden="true"
                  className="mt-0.5 shrink-0 text-red-600 dark:text-red-400"
                />
                <span className="text-xs text-red-800 dark:text-red-300">
                  Enquanto estiver desligada, um passageiro em qualquer
                  província do país pode pedir uma corrida, mesmo onde não há
                  motoristas. Volte a ligá-la assim que o problema estiver
                  resolvido.
                </span>
              </div>
            )}

            {/*
             * "Never written" and "somebody turned it on" are different facts,
             * and the screen says which. Without it, a document that never
             * existed looks like a decision somebody took.
             */}
            {!exists ? (
              <p className="flex flex-row items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                <Globe2 size={13} aria-hidden="true" />
                Esta definição ainda nunca foi alterada: enquanto não for, vale{' '}
                <strong>ligada</strong>.
              </p>
            ) : (
              <LastChange at={settings?.updated_at} by={settings?.updated_by} />
            )}
          </>
        )}
      </SettingsGroup>
    </div>
  )
}
