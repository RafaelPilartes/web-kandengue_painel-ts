import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Save } from 'lucide-react'
import {
  APP_VERSION_MIN_RULE,
  APP_VERSION_TARGET_LABELS,
  APP_VERSION_TARGETS
} from '@rafaelpilartes/kandengue-shared/constants'
import type { AppVersionTarget } from '@rafaelpilartes/kandengue-shared/constants'
import { useAppConfigViewModel } from '@/viewModels/AppConfigViewModel'
import type { AppVersionsPayload } from '@/core/interfaces/IAdminConfigRepository'
import { showToast } from '@/utils/toasts'
import { useConfirm } from '@/hooks/useConfirm'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/field'
import { SettingsGroup } from '@/components/ui/settings-group'
import { LastChange, SettingsLoading } from './LastChange'

type Campo = keyof AppVersionsPayload

const vazio: AppVersionsPayload = {
  min_version_driver_android: '',
  min_version_driver_ios: '',
  latest_version_driver_android: '',
  latest_version_driver_ios: '',
  min_version_passenger_android: '',
  min_version_passenger_ios: '',
  latest_version_passenger_android: '',
  latest_version_passenger_ios: ''
}

/** Compara `x.y.z` por número. `'1.10.0' > '1.9.0'`, que em texto não é. */
function compareVersions(a: string, b: string): number {
  const parse = (v: string) =>
    v.split('-')[0].split('.').map(p => Number.parseInt(p, 10) || 0)
  const [l, r] = [parse(a), parse(b)]
  for (let i = 0; i < 3; i++) {
    const d = (l[i] ?? 0) - (r[i] ?? 0)
    if (d !== 0) return d < 0 ? -1 : 1
  }
  return 0
}

const ehSemver = (v: string) => /^\d+\.\d+\.\d+$/.test(v)

/**
 * O portão de versão das apps, por app e por plataforma.
 *
 * A regra do campo `nota` do documento está no ecrã, não escondida numa
 * consola: subir um mínimo antes de a loja aprovar essa versão deixa toda a
 * base instalada dessa plataforma sem saída, porque o botão leva a uma loja
 * que ainda não tem a versão. São quatro campos e não dois porque a Apple e
 * a Google aprovam em dias diferentes.
 */
export function AppVersionsSettings() {
  const { appVersions, isLoadingAppVersions, saveAppVersions } =
    useAppConfigViewModel()

  const confirm = useConfirm()
  const [form, setForm] = useState<AppVersionsPayload>(vazio)

  useEffect(() => {
    if (!appVersions) return
    setForm({
      min_version_driver_android: appVersions.min_version_driver_android ?? '',
      min_version_driver_ios: appVersions.min_version_driver_ios ?? '',
      latest_version_driver_android:
        appVersions.latest_version_driver_android ?? '',
      latest_version_driver_ios: appVersions.latest_version_driver_ios ?? '',
      min_version_passenger_android:
        appVersions.min_version_passenger_android ?? '',
      min_version_passenger_ios: appVersions.min_version_passenger_ios ?? '',
      latest_version_passenger_android:
        appVersions.latest_version_passenger_android ?? '',
      latest_version_passenger_ios:
        appVersions.latest_version_passenger_ios ?? ''
    })
  }, [appVersions])

  // Que mínimos é que esta gravação SOBE. É a lista que a confirmação mostra.
  const minimosQueSobem = useMemo(() => {
    if (!appVersions) return []
    return APP_VERSION_TARGETS.filter(target => {
      const campo = `min_version_${target}` as Campo
      const antes = appVersions[campo] ?? ''
      const agora = form[campo]
      return (
        ehSemver(agora) && ehSemver(antes) && compareVersions(agora, antes) > 0
      )
    })
  }, [appVersions, form])

  const erros = useMemo(() => {
    const lista: string[] = []
    for (const target of APP_VERSION_TARGETS) {
      const name = APP_VERSION_TARGET_LABELS[target]
      if (!ehSemver(form[`min_version_${target}` as Campo]))
        lista.push(`${name}: a versão mínima tem de ter o formato 1.2.0`)
      if (!ehSemver(form[`latest_version_${target}` as Campo]))
        lista.push(`${name}: a versão mais recente tem de ter o formato 1.2.0`)
    }
    for (const target of APP_VERSION_TARGETS) {
      const min = form[`min_version_${target}` as Campo]
      const latest = form[`latest_version_${target}` as Campo]
      if (
        ehSemver(min) &&
        ehSemver(latest) &&
        compareVersions(min, latest) > 0
      ) {
        lista.push(
          `${APP_VERSION_TARGET_LABELS[target]}: o mínimo (${min}) está acima da versão mais recente (${latest})`
        )
      }
    }
    return lista
  }, [form])

  const alterado = useMemo(() => {
    if (!appVersions) return false
    return (Object.keys(form) as Campo[]).some(
      k => (appVersions[k] ?? '') !== form[k]
    )
  }, [appVersions, form])

  async function handleSave() {
    if (erros.length > 0) return

    // Subir um mínimo bloqueia gente. Pedir confirmação a dizer quem é que
    // fica bloqueado é o mínimo antes de uma escrita destas.
    if (minimosQueSobem.length > 0) {
      const confirmed = await confirm({
        title: 'Subir a versão mínima e bloquear apps?',
        description:
          'Quem tiver uma versão inferior fica bloqueado no arranque, com um botão para a loja. Confirme que a loja já aprovou essas versões.',
        confirmLabel: 'Subir versão mínima',
        tone: 'danger',
        children: (
          <ul className="list-inside list-disc text-sm text-gray-700 dark:text-gray-200">
            {minimosQueSobem.map(t => (
              <li key={t}>
                {APP_VERSION_TARGET_LABELS[t]}: mínimo{' '}
                <strong>{form[`min_version_${t}` as Campo]}</strong>
              </li>
            ))}
          </ul>
        )
      })
      if (!confirmed) return
    }

    try {
      const result = await saveAppVersions.mutateAsync(form)
      if (result.changed) {
        const n = result.changed_fields.length
        showToast(
          'success',
          `Versões guardadas (${n} ${n === 1 ? 'valor alterado' : 'valores alterados'}).`
        )
      } else {
        showToast('info', 'Nada mudou.')
      }
    } catch (error) {
      showToast(
        'error',
        error instanceof Error
          ? error.message
          : 'Não foi possível guardar as versões.'
      )
    }
  }

  if (isLoadingAppVersions) return <SettingsLoading />

  return (
    <div className="flex flex-col gap-6">
      {/* The rule, on the screen: the same sentence lives in the document's note. */}
      <div className="flex items-start gap-3 rounded-md border border-amber-200 bg-amber-50 p-4 dark:border-amber-800/50 dark:bg-amber-900/20">
        <AlertTriangle
          size={18}
          aria-hidden="true"
          className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400"
        />
        <p className="text-sm text-gray-700 dark:text-gray-200">
          {APP_VERSION_MIN_RULE}
        </p>
      </div>

      {APP_VERSION_TARGETS.map(target => (
        <Linha
          key={target}
          target={target}
          min={form[`min_version_${target}` as Campo]}
          latest={form[`latest_version_${target}` as Campo]}
          sobeOMinimo={minimosQueSobem.includes(target)}
          onChange={(campo, valor) =>
            setForm(prev => ({ ...prev, [campo]: valor }))
          }
        />
      ))}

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
          <LastChange at={appVersions?.updated_at} by={appVersions?.updated_by} />
          {alterado && erros.length === 0 && (
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {minimosQueSobem.length > 0
                ? `${minimosQueSobem.length} versão(ões) mínima(s) a subir: vai pedir confirmação.`
                : 'Nenhuma versão mínima sobe nesta gravação.'}
            </span>
          )}
        </div>
        <Button
          icon={<Save size={16} aria-hidden="true" />}
          onClick={handleSave}
          disabled={!alterado || erros.length > 0}
          loading={saveAppVersions.isPending}
        >
          Guardar versões
        </Button>
      </div>
    </div>
  )
}

function Linha({
  target,
  min,
  latest,
  sobeOMinimo,
  onChange
}: {
  target: AppVersionTarget
  min: string
  latest: string
  sobeOMinimo: boolean
  onChange: (campo: Campo, valor: string) => void
}) {
  return (
    <SettingsGroup
      title={APP_VERSION_TARGET_LABELS[target]}
      description={
        sobeOMinimo
          ? 'A versão mínima sobe nesta gravação: vai pedir confirmação.'
          : 'Versão mínima bloqueia a app; a mais recente só convida a actualizar.'
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          label="Versão mínima exigida"
          hint="Quem tiver uma versão inferior fica bloqueado."
          value={min}
          onChange={e =>
            onChange(`min_version_${target}` as Campo, e.target.value)
          }
          placeholder="1.2.0"
        />
        <FormField
          label="Versão mais recente"
          hint="Apenas convida a actualizar."
          value={latest}
          onChange={e =>
            onChange(`latest_version_${target}` as Campo, e.target.value)
          }
          placeholder="1.2.0"
        />
      </div>
    </SettingsGroup>
  )
}
