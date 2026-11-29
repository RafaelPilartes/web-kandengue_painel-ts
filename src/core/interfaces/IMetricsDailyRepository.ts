import type { IBaseRepository } from './IBaseRepository'
import type { MetricsDailyDoc } from '../entities/MetricsDaily'

/**
 * **Read-only.** `metrics_daily` is written by a server function; the rules
 * give the admin read access and nothing else.
 */
export interface IMetricsDailyRepository
  extends Omit<IBaseRepository<MetricsDailyDoc>, 'create' | 'update' | 'delete'> {
  /** Days `fromDay`..`toDay` inclusive ('YYYY-MM-DD'), oldest first. */
  getRange(fromDay: string, toDay: string): Promise<MetricsDailyDoc[]>
}
