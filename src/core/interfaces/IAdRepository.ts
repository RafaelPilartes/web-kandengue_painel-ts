import type { AdStatus } from '@rafaelpilartes/kandengue-shared/types'
import type { IBaseRepository } from './IBaseRepository'
import type { AdEntity, AdStatsDay } from '../entities/Ad'

/**
 * **Read-only.** `ads` and `ad_stats_daily` are written by the API only (the
 * rules give the admin read access and nothing else); the writes are in
 * `IAdminAdRepository`.
 */
export interface IAdRepository
  extends Omit<IBaseRepository<AdEntity>, 'create' | 'update' | 'delete'> {
  /**
   * Prefix search on `name_search` (the normalised internal name), plus an
   * exact-id hit when the term looks like a document id. The index covers the
   * status filter only, never the type: a type filter is not offered here.
   */
  searchByName(
    term: string,
    opts?: { status?: AdStatus; limit?: number }
  ): Promise<AdEntity[]>

  /** Daily rows of one ad for the days `fromDay`..`toDay` inclusive, oldest first. */
  getStatsRange(
    adId: string,
    fromDay: string,
    toDay: string
  ): Promise<AdStatsDay[]>
}
