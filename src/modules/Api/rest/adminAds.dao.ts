import ApiDAO from './Api.dao'
import type { AdStatus } from '@rafaelpilartes/kandengue-shared/types'
import type {
  AdWritePayload,
  IAdminAdRepository
} from '@/core/interfaces/IAdminAdRepository'

/** The id goes in the path: an odd character must not break the route. */
function path(id: string, suffix = ''): string {
  return `/api/v1/admin/ads/${encodeURIComponent(id)}${suffix}`
}

export class AdminAdsDAO implements IAdminAdRepository {
  async create(payload: AdWritePayload): Promise<{ id: string }> {
    return ApiDAO.post<{ id: string }>('/api/v1/admin/ads', payload)
  }

  async update(id: string, payload: AdWritePayload): Promise<void> {
    await ApiDAO.put(path(id), payload)
  }

  async setStatus(id: string, status: AdStatus): Promise<void> {
    await ApiDAO.patch(path(id, '/status'), { status })
  }
}
