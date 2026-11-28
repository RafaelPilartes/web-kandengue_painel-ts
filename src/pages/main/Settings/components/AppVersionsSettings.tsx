import { useMemo, useState } from 'react'
import { AlertTriangle } from 'lucide-react'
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
import { DataRow, DataTable } from '@/components/list/DataTable'
import type { DataTableColumn } from '@/components/list/DataTable'
import {
  AppVersionDrawer,
  risingMinimums,
  type VersionField
} from './AppVersionDrawer'
import { LastChange, SettingsLoading } from './LastChange'

const COLUMNS: DataTableColumn[] = [
  { key: 'app', header: 'Aplicação', mobile: 'title' },
  { key: 'min', header: 'Mínima', mobileLabel: true },
  { key: 'latest', header: 'Mais recente', mobileLabel: true }
]

/**
 * The version gate of the apps, per app and per platform.
 *
 * The rule from the document's `nota` field is on screen, not hidden in a
 * console: raising a minimum before the store approves that version leaves the
 * whole installed base of that platform with no way out, because the button
 * leads to a store that does not have the version yet. There are four rows and
 * not two because Apple and Google approve on different days.
 *
 * The list only summarises; each row opens a drawer with the two fields of
 * that platform. The request is still the same 8-field object.
 */
export function AppVersionsSettings() {
  const { appVersions, isLoadingAppVersions, saveAppVersions } =
    useAppConfigViewModel()

  const confirm = useConfirm()
  const [editing, setEditing] = useState<AppVersionTarget | null>(null)

  // The stored document as the full 8-field object (missing keys as '').
  const current = useMemo<AppVersionsPayload | null>(() => {
    if (!appVersions) return null
    const out = {} as AppVersionsPayload
    for (const target of APP_VERSION_TARGETS) {
      for (const prefix of ['min_version_', 'latest_version_']) {
        const key = `${prefix}${target}` as VersionField
        out[key] = appVersions[key] ?? ''
      }
    }
    return out
  }, [appVersions])

  /** Writes the full object; true when it went through, false when cancelled or failed. */
  async function handleSave(next: AppVersionsPayload): Promise<boolean> {
    if (!current) return false
    const rising = risingMinimums(current, next)

    // Raising a minimum blocks people. Asking for confirmation, naming who
    // gets blocked, is the least before a write like this.
    if (rising.length > 0) {
      const confirmed = await confirm({
        title: 'Subir a versão mínima e bloquear apps?',
        description:
          'Quem tiver uma versão inferior fica bloqueado no arranque, com um botão para a loja. Confirme que a loja já aprovou essas versões.',
        confirmLabel: 'Subir versão mínima',
        tone: 'danger',
        children: (
          <ul className="list-inside list-disc text-sm text-gray-700 dark:text-gray-200">
            {rising.map(t => (
              <li key={t}>
                {APP_VERSION_TARGET_LABELS[t]}: mínimo{' '}
                <strong>{next[`min_version_${t}` as VersionField]}</strong>
              </li>
            ))}
          </ul>
        )
      })
      if (!confirmed) return false
    }

    try {
      const result = await saveAppVersions.mutateAsync(next)
      if (result.changed) {
        const n = result.changed_fields.length
        showToast(
          'success',
          `Versões guardadas (${n} ${n === 1 ? 'valor alterado' : 'valores alterados'}).`
        )
      } else {
        showToast('info', 'Nada mudou.')
      }
      return true
    } catch (error) {
      showToast(
        'error',
        error instanceof Error
          ? error.message
          : 'Não foi possível guardar as versões.'
      )
      return false
    }
  }

  if (isLoadingAppVersions || !current) return <SettingsLoading />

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

      <DataTable
        columns={COLUMNS}
        caption="Versões das aplicações"
        state={{ isLoading: false, isError: false, isEmpty: false }}
        empty={{ title: 'Sem versões configuradas' }}
      >
        {APP_VERSION_TARGETS.map(target => {
          const name = APP_VERSION_TARGET_LABELS[target]
          return (
            <DataRow
              key={target}
              label={`Abrir ${name}`}
              onOpen={() => setEditing(target)}
            >
              <td className="px-3 py-3 font-medium text-dark dark:text-light">
                {name}
              </td>
              <td className="px-3 py-3 tabular-nums">
                {current[`min_version_${target}` as VersionField] || '—'}
              </td>
              <td className="px-3 py-3 tabular-nums">
                {current[`latest_version_${target}` as VersionField] || '—'}
              </td>
            </DataRow>
          )
        })}
      </DataTable>

      <LastChange at={appVersions?.updated_at} by={appVersions?.updated_by} />

      {editing && (
        <AppVersionDrawer
          key={editing}
          target={editing}
          current={current}
          onSave={handleSave}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}
