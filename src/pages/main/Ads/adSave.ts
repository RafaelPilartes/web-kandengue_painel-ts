import type { AdStatus } from '@rafaelpilartes/kandengue-shared/types'
import type { AdWritePayload } from '@/core/interfaces/IAdminAdRepository'

export interface EditSaveDeps {
  update: (id: string, payload: AdWritePayload) => Promise<unknown>
  setStatus: (id: string, status: AdStatus) => Promise<unknown>
}

export type EditSaveResult =
  | { ok: true; message: string }
  /** The PUT went through but the status change did not. */
  | { ok: false; savedButStatusFailed: true; error: unknown }

/** What the admin is told after an edit, from the status asked for. */
export function editSavedMessage(current: AdStatus, requested: AdStatus): string {
  if (requested === current) return 'Anúncio actualizado.'
  if (requested === 'active')
    return current === 'draft' ? 'Anúncio publicado.' : 'Anúncio actualizado e activado.'
  return 'Anúncio actualizado.'
}

/**
 * Saves an edit: `PUT` the content (the API's update schema has no `status`,
 * so it is not sent), then `PATCH /status` when the admin asked for a status
 * other than the ad's current one. A failed PUT throws; a failed PATCH is
 * reported, because by then the content is already saved.
 */
export async function saveEditedAd(
  id: string,
  payload: AdWritePayload,
  current: AdStatus,
  requested: AdStatus,
  deps: EditSaveDeps
): Promise<EditSaveResult> {
  const { status: _status, ...content } = payload
  await deps.update(id, content as AdWritePayload)
  if (requested !== current) {
    try {
      await deps.setStatus(id, requested)
    } catch (error) {
      return { ok: false, savedButStatusFailed: true, error }
    }
  }
  return { ok: true, message: editSavedMessage(current, requested) }
}
