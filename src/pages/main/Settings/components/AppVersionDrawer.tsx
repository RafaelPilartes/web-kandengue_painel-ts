import { useMemo, useState } from 'react'
import { Save } from 'lucide-react'
import {
  APP_VERSION_TARGET_LABELS,
  APP_VERSION_TARGETS
} from '@rafaelpilartes/kandengue-shared/constants'
import type { AppVersionTarget } from '@rafaelpilartes/kandengue-shared/constants'
import type { AppVersionsPayload } from '@/core/interfaces/IAdminConfigRepository'
import { AppModal } from '@/components/modal/AppModal'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/field'

export type VersionField = keyof AppVersionsPayload

/** Compares `x.y.z` numerically: `'1.10.0' > '1.9.0'`, which as text it is not. */
export function compareVersions(a: string, b: string): number {
  const parse = (v: string) =>
    v.split('-')[0].split('.').map(p => Number.parseInt(p, 10) || 0)
  const [l, r] = [parse(a), parse(b)]
  for (let i = 0; i < 3; i++) {
    const d = (l[i] ?? 0) - (r[i] ?? 0)
    if (d !== 0) return d < 0 ? -1 : 1
  }
  return 0
}

export const isSemver = (v: string) => /^\d+\.\d+\.\d+$/.test(v)

/** Validation of one app and platform's two version fields. */
export function targetVersionErrors(
  form: AppVersionsPayload,
  target: AppVersionTarget
): string[] {
  const name = APP_VERSION_TARGET_LABELS[target]
  const min = form[`min_version_${target}` as VersionField]
  const latest = form[`latest_version_${target}` as VersionField]
  const list: string[] = []
  if (!isSemver(min)) list.push(`${name}: a versão mínima tem de ter o formato 1.2.0`)
  if (!isSemver(latest))
    list.push(`${name}: a versão mais recente tem de ter o formato 1.2.0`)
  if (isSemver(min) && isSemver(latest) && compareVersions(min, latest) > 0) {
    list.push(`${name}: o mínimo (${min}) está acima da versão mais recente (${latest})`)
  }
  return list
}

/** Validation of the whole 8-field object, as the screen always did. */
export function versionErrors(form: AppVersionsPayload): string[] {
  return APP_VERSION_TARGETS.flatMap(target => targetVersionErrors(form, target))
}

/** Which minimums this save RAISES, comparing the stored values to the new ones. */
export function risingMinimums(
  stored: AppVersionsPayload,
  next: AppVersionsPayload
): AppVersionTarget[] {
  return APP_VERSION_TARGETS.filter(target => {
    const field = `min_version_${target}` as VersionField
    const before = stored[field] ?? ''
    const now = next[field]
    return isSemver(now) && isSemver(before) && compareVersions(now, before) > 0
  })
}

/**
 * The two version fields of one app and platform. It starts from the full
 * 8-field object, changes only this platform's two keys and hands the whole
 * object to `onSave`, so what is written is the same as before.
 */
export function AppVersionDrawer({
  target,
  current,
  onSave,
  onClose
}: {
  target: AppVersionTarget
  /** The stored values, all 8 keys. */
  current: AppVersionsPayload
  /** Resolves true when the document was written (the drawer then closes). */
  onSave: (next: AppVersionsPayload) => Promise<boolean>
  onClose: () => void
}) {
  const minKey = `min_version_${target}` as VersionField
  const latestKey = `latest_version_${target}` as VersionField
  const [form, setForm] = useState<AppVersionsPayload>(current)
  const [saving, setSaving] = useState(false)

  const errors = useMemo(() => versionErrors(form), [form])
  // The whole object is written, so a broken platform blocks the save, but
  // this drawer can only fix its own: the others are named, not listed.
  const ownErrors = useMemo(() => targetVersionErrors(form, target), [form, target])
  const brokenElsewhere = useMemo(
    () =>
      APP_VERSION_TARGETS.filter(
        other => other !== target && targetVersionErrors(form, other).length > 0
      ),
    [form, target]
  )
  const changed = form[minKey] !== current[minKey] || form[latestKey] !== current[latestKey]
  const raises = risingMinimums(current, form).includes(target)

  async function handleSave() {
    if (errors.length > 0) return
    setSaving(true)
    try {
      if (await onSave(form)) onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <AppModal
      isOpen
      onClose={onClose}
      variant="drawer"
      size="md"
      title={APP_VERSION_TARGET_LABELS[target]}
      description="A versão mínima bloqueia a app; a mais recente só convida a actualizar."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            icon={<Save size={16} aria-hidden="true" />}
            onClick={handleSave}
            disabled={!changed || errors.length > 0}
            loading={saving}
          >
            Guardar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <FormField
          label="Versão mínima exigida"
          hint="Quem tiver uma versão inferior fica bloqueado."
          value={form[minKey]}
          onChange={e => setForm(prev => ({ ...prev, [minKey]: e.target.value }))}
          placeholder="1.2.0"
        />
        <FormField
          label="Versão mais recente"
          hint="Apenas convida a actualizar."
          value={form[latestKey]}
          onChange={e => setForm(prev => ({ ...prev, [latestKey]: e.target.value }))}
          placeholder="1.2.0"
        />
        {raises && (
          <p className="text-xs text-gray-500 dark:text-gray-400">
            A versão mínima sobe nesta gravação: vai pedir confirmação.
          </p>
        )}
        {brokenElsewhere.length > 0 && (
          <p
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-800/50 dark:bg-red-900/20 dark:text-red-300"
          >
            Corrija primeiro os valores de{' '}
            {brokenElsewhere.map(other => APP_VERSION_TARGET_LABELS[other]).join(', ')}:
            só se pode guardar com todas as versões válidas.
          </p>
        )}
        {ownErrors.length > 0 && (
          <ul
            role="alert"
            className="list-inside list-disc space-y-1 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-800/50 dark:bg-red-900/20 dark:text-red-300"
          >
            {ownErrors.map(e => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}
      </div>
    </AppModal>
  )
}
