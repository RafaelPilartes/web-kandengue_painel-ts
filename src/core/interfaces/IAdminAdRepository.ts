import type { AdInterface } from '@rafaelpilartes/kandengue-shared/interfaces'
import type { AdStatus } from '@rafaelpilartes/kandengue-shared/types'

/**
 * The body of `POST /api/v1/admin/ads` and `PUT /api/v1/admin/ads/:id`: the
 * lib's `AdInterface` without what the server owns (`id`, `created_*`,
 * `updated_*`, `stats_total`), and with the two dates as ISO strings.
 */
export type AdWritePayload = Omit<
  AdInterface,
  | 'id'
  | 'created_by'
  | 'created_at'
  | 'updated_by'
  | 'updated_at'
  | 'start_at'
  | 'end_at'
> & {
  start_at: string
  end_at: string
}

/**
 * Writes of ads, all through the API (validation per type, audit log, and
 * `name_search` are the server's). Reading is `IAdRepository`.
 */
export interface IAdminAdRepository {
  create(payload: AdWritePayload): Promise<{ id: string }>
  update(id: string, payload: AdWritePayload): Promise<void>
  setStatus(id: string, status: AdStatus): Promise<void>
}
