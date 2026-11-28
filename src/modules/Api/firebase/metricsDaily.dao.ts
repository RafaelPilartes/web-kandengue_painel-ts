import {
  documentId,
  getDocs,
  limit as fbLimit,
  orderBy,
  query,
  where
} from 'firebase/firestore'
import {
  metricsDailyConverter,
  type MetricsDailyDoc
} from '@/core/entities/MetricsDaily'
import type { IMetricsDailyRepository } from '@/core/interfaces/IMetricsDailyRepository'
import { firebaseCollections } from '@/constants/firebaseCollections'
import { ReadOnlyDAO } from './ReadOnlyDAO'

/** A year plus slack; a range wider than this is clamped by the caller. */
export const METRICS_RANGE_LIMIT = 400

export class FirebaseMetricsDailyDAO
  extends ReadOnlyDAO<MetricsDailyDoc>
  implements IMetricsDailyRepository
{
  constructor() {
    super(
      firebaseCollections.metricsDaily.root,
      metricsDailyConverter,
      'mday'
    )
  }

  async getRange(fromDay: string, toDay: string): Promise<MetricsDailyDoc[]> {
    try {
      const snap = await getDocs(
        query(
          this.ref,
          where(documentId(), '>=', fromDay),
          where(documentId(), '<=', toDay),
          orderBy(documentId()),
          fbLimit(METRICS_RANGE_LIMIT)
        )
      )
      return snap.docs.map(d => this.toEntity(d))
    } catch (err) {
      this.fail('getRange', err)
    }
  }
}
