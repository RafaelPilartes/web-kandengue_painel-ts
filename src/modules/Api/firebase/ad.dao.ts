// modules/Api/firebase/ad.dao.ts
//
// **Read-only.** `ads` and `ad_stats_daily` are written by the API (batched
// with the events); the rules give the admin read access to both and nothing
// else. Writes are `modules/Api/rest/adminAds.dao.ts`.
import {
  collection,
  getDocs,
  limit as fbLimit,
  orderBy,
  query,
  where
} from 'firebase/firestore'
import {
  SEARCH_MIN_LENGTH,
  SEARCH_PREFIX_END,
  normalizeSearchName,
  parseSearchTerm
} from '@rafaelpilartes/kandengue-shared/functions'
import type { AdStatus } from '@rafaelpilartes/kandengue-shared/types'
import { db } from '@/config/firebase.config'
import {
  adConverter,
  normaliseStatsDay,
  type AdEntity,
  type AdStatsDay
} from '@/core/entities/Ad'
import type { IAdRepository } from '@/core/interfaces/IAdRepository'
import { firebaseCollections } from '@/constants/firebaseCollections'
import { ReadOnlyDAO } from './ReadOnlyDAO'

/** 90 days is the most the screen asks for; one row per day, plus slack. */
export const AD_STATS_RANGE_LIMIT = 100

/** How many ads a name search returns: one short list, never a page. */
export const AD_SEARCH_LIMIT = 10

export class FirebaseAdDAO
  extends ReadOnlyDAO<AdEntity>
  implements IAdRepository
{
  private readonly statsRef = collection(
    db,
    firebaseCollections.adStatsDaily.root
  )

  constructor() {
    super(firebaseCollections.ads.root, adConverter, 'ad')
  }

  async searchByName(
    term: string,
    opts: { status?: AdStatus; limit?: number } = {}
  ): Promise<AdEntity[]> {
    try {
      const prefix = normalizeSearchName(term)
      if (prefix.length < SEARCH_MIN_LENGTH) return []

      const filters: Partial<AdEntity> | undefined = opts.status
        ? { status: opts.status }
        : undefined
      const parsed = parseSearchTerm(term)

      const [byId, byPrefix] = await Promise.all([
        parsed.kind === 'id' ? this.getById(parsed.value) : Promise.resolve(null),
        getDocs(
          query(
            this.ref,
            ...this.equalityConstraints(filters),
            orderBy('name_search'),
            where('name_search', '>=', prefix),
            where('name_search', '<=', prefix + SEARCH_PREFIX_END),
            fbLimit(opts.limit ?? AD_SEARCH_LIMIT)
          )
        ).then(snap => snap.docs.map(d => this.toEntity(d)))
      ])

      // The id hit is read by id, so it skipped the status filter above.
      const idHit = byId && this.matchesFilters(byId, filters) ? byId : null
      const seen = new Set<string>()
      return [...(idHit ? [idHit] : []), ...byPrefix].filter(ad =>
        seen.has(ad.id) ? false : (seen.add(ad.id), true)
      )
    } catch (err) {
      this.fail('searchByName', err)
    }
  }

  async getStatsRange(
    adId: string,
    fromDay: string,
    toDay: string
  ): Promise<AdStatsDay[]> {
    try {
      const snap = await getDocs(
        query(
          this.statsRef,
          where('ad_id', '==', adId),
          where('day', '>=', fromDay),
          where('day', '<=', toDay),
          orderBy('day'),
          fbLimit(AD_STATS_RANGE_LIMIT)
        )
      )
      return snap.docs.map(d => normaliseStatsDay(d.data()))
    } catch (err) {
      this.fail('getStatsRange', err)
    }
  }
}
