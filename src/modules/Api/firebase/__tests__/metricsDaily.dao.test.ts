import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest'
import { doc, setDoc, Timestamp } from 'firebase/firestore'

vi.mock('@/config/firebase.config', async () => {
  const { testDb } = await import('@/test/firebase.emulator')
  return { db: testDb, auth: {}, storage: {} }
})

const { testDb, assertEmulatorRunning, clearCollection } =
  await import('@/test/firebase.emulator')
const { FirebaseMetricsDailyDAO } =
  await import('@/modules/Api/firebase/metricsDaily.dao')
const { AppError } = await import('@/domain/errors/AppError')

const COLLECTION = 'metrics_daily'

async function seed(day: string, data: Record<string, unknown>) {
  await setDoc(doc(testDb, `${COLLECTION}/${day}`), data)
}

describe('FirebaseMetricsDailyDAO', () => {
  let dao: InstanceType<typeof FirebaseMetricsDailyDAO>

  beforeAll(async () => {
    await assertEmulatorRunning()
  })

  beforeEach(async () => {
    await clearCollection(COLLECTION)
    dao = new FirebaseMetricsDailyDAO()
  })

  it('getRange returns the days inclusive, oldest first, with missing fields as 0', async () => {
    await seed('2026-11-03', { stale: true })
    await seed('2026-11-01', {
      day: '2026-11-01',
      rides_completed: 4,
      computed_at: Timestamp.fromDate(new Date('2026-11-02T08:00:00Z')),
      rides_completed_by_type: { car: 4 }
    })
    await seed('2026-11-02', { day: '2026-11-02', rides_completed: 1 })
    await seed('2026-10-31', { day: '2026-10-31', rides_completed: 9 })
    await seed('2026-11-04', { day: '2026-11-04', rides_completed: 9 })

    const range = await dao.getRange('2026-11-01', '2026-11-03')

    expect(range.map(d => d.id)).toEqual(['2026-11-01', '2026-11-02', '2026-11-03'])
    expect(range[0].computed_at).toBeInstanceOf(Date)
    expect(range[0].rides_completed_by_type).toEqual({
      delivery: 0,
      moto_taxi: 0,
      car: 4
    })
    expect(range[2]).toMatchObject({ stale: true, rides_completed: 0 })
  })

  it('is read-only', async () => {
    await expect(dao.create({} as never)).rejects.toBeInstanceOf(AppError)
    await expect(dao.update('2026-11-01', {})).rejects.toBeInstanceOf(AppError)
    await expect(dao.delete('2026-11-01')).rejects.toBeInstanceOf(AppError)
  })
})
