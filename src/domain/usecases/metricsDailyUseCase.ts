import { ApiRepository } from '@/modules/Api/factory'
import { BaseUseCase } from './BaseUseCase'
import type { MetricsDailyDoc } from '@/core/entities/MetricsDaily'

export class MetricsDailyUseCase extends BaseUseCase {
  protected readonly context = 'MetricsDailyUseCase'

  private get repository() {
    return ApiRepository.metricsDaily
  }

  executeGetRange(fromDay: string, toDay: string): Promise<MetricsDailyDoc[]> {
    return this.run('getRange', () => this.repository.getRange(fromDay, toDay))
  }
}

export const metricsDailyUseCase = new MetricsDailyUseCase()
