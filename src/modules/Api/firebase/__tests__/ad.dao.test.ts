import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest'
import { doc, setDoc, Timestamp } from 'firebase/firestore'

vi.mock('@/config/firebase.config', async () => {
  const { testDb } = await import('@/test/firebase.emulator')
  return { db: testDb, auth: {}, storage: {} }
})

const { testDb, assertEmulatorRunning, clearCollection } =
  await import('@/test/firebase.emulator')
const { FirebaseAdDAO } = await import('@/modules/Api/firebase/ad.dao')
const { AppError } = await import('@/domain/errors/AppError')

const ADS = 'ads'
const STATS = 'ad_stats_daily'
const ts = (iso: string) => Timestamp.fromDate(new Date(iso))

/*
 * Seeded with `setDoc`, never through the DAO: it is read-only here (the API
 * writes ads and their daily counters), and the emulator runs without rules.
 */
async function seedAd(id: string, over: Record<string, unknown> = {}) {
  await setDoc(doc(testDb, `${ADS}/${id}`), {
    type: 'app_screen',
    status: 'active',
    internal_name: id,
    name_search: id.toLowerCase(),
    title: `Título ${id}`,
    cta_label: 'Ver',
    card_image: { url: 'https://i.test/a.webp', path: 'ads/k/card_1.webp', width: 1200, height: 600 },
    text_tone: 'light',
    start_at: ts('2026-12-01T00:00:00Z'),
    end_at: ts('2026-12-31T00:00:00Z'),
    priority: 50,
    audience: {},
    created_by: 'adm',
    created_at: ts('2026-11-01T00:00:00Z'),
    stats_total: { views: 10, clicks: 2, cta_clicks: 1, story_completions: 0 },
    ...over
  })
}

async function seedStat(adId: string, day: string, views: number, over: Record<string, unknown> = {}) {
  await setDoc(doc(testDb, `${STATS}/${adId}_${day}`), {
    ad_id: adId,
    day,
    views,
    clicks: 1,
    cta_clicks: 0,
    story_completions: 0,
    ...over
  })
}

describe('FirebaseAdDAO', () => {
  let dao: InstanceType<typeof FirebaseAdDAO>

  beforeAll(async () => {
    await assertEmulatorRunning()
  })

  beforeEach(async () => {
    await clearCollection(ADS)
    await clearCollection(STATS)
    dao = new FirebaseAdDAO()
  })

  describe('list (status / type filters, created_at desc, cursor)', () => {
    beforeEach(async () => {
      await seedAd('a1', { status: 'active', type: 'partner', created_at: ts('2026-11-01T00:00:00Z') })
      await seedAd('a2', { status: 'draft', type: 'partner', created_at: ts('2026-11-02T00:00:00Z') })
      await seedAd('a3', { status: 'active', type: 'story', created_at: ts('2026-11-03T00:00:00Z') })
      await seedAd('a4', { status: 'paused', type: 'promo_code', created_at: ts('2026-11-04T00:00:00Z') })
    })

    it('newest first, converting Timestamps to Dates', async () => {
      const page = await dao.getAll({ orderBy: 'created_at', orderDirection: 'desc', limit: 10 })
      expect(page.data.map(a => a.id)).toEqual(['a4', 'a3', 'a2', 'a1'])
      expect(page.data[0].created_at).toBeInstanceOf(Date)
      expect(page.data[0].start_at).toBeInstanceOf(Date)
    })

    it('filters by status, by type, and by both', async () => {
      const byStatus = await dao.getAll({ filters: { status: 'active' }, orderBy: 'created_at', orderDirection: 'desc' })
      expect(byStatus.data.map(a => a.id)).toEqual(['a3', 'a1'])
      const byType = await dao.getAll({ filters: { type: 'partner' }, orderBy: 'created_at', orderDirection: 'desc' })
      expect(byType.data.map(a => a.id)).toEqual(['a2', 'a1'])
      const both = await dao.getAll({
        filters: { status: 'active', type: 'partner' },
        orderBy: 'created_at',
        orderDirection: 'desc'
      })
      expect(both.data.map(a => a.id)).toEqual(['a1'])
    })

    it('pages by cursor', async () => {
      const first = await dao.getAll({ orderBy: 'created_at', orderDirection: 'desc', limit: 3 })
      expect(first.data.map(a => a.id)).toEqual(['a4', 'a3', 'a2'])
      expect(first.pagination?.hasMore).toBe(true)
      const second = await dao.getAll({
        orderBy: 'created_at',
        orderDirection: 'desc',
        limit: 3,
        after: first.pagination?.cursor
      })
      expect(second.data.map(a => a.id)).toEqual(['a1'])
      expect(second.pagination?.hasMore).toBe(false)
    })

    it('counts on the server, respecting the filters', async () => {
      expect(await dao.count()).toBe(4)
      expect(await dao.count({ filters: { status: 'active' } })).toBe(2)
      expect(await dao.count({ filters: { type: 'partner' } })).toBe(2)
      expect(await dao.count({ filters: { status: 'active', type: 'story' } })).toBe(1)
      expect(await dao.count({ filters: { status: 'archived' } })).toBe(0)
    })
  })

  describe('converter', () => {
    it('fills a missing audience, counters and tone, so a screen never meets undefined', async () => {
      await setDoc(doc(testDb, `${ADS}/bare`), {
        type: 'app_screen',
        status: 'draft',
        internal_name: 'Bare',
        title: 'Bare',
        cta_label: 'x',
        start_at: ts('2026-12-01T00:00:00Z'),
        end_at: ts('2026-12-02T00:00:00Z'),
        created_at: ts('2026-11-01T00:00:00Z')
      })
      const ad = await dao.getById('bare')
      expect(ad?.audience).toEqual({})
      expect(ad?.stats_total).toEqual({ views: 0, clicks: 0, cta_clicks: 0, story_completions: 0 })
      expect(ad?.text_tone).toBe('light')
      expect(ad?.priority).toBe(0)
    })
  })

  describe('searchByName', () => {
    beforeEach(async () => {
      await seedAd('p1', { internal_name: 'Promoção Verão', name_search: 'promocao verao', status: 'active' })
      await seedAd('p2', { internal_name: 'Promo Natal', name_search: 'promo natal', status: 'draft' })
      await seedAd('b1', { internal_name: 'Banco Atlântico', name_search: 'banco atlantico', status: 'active' })
    })

    it('matches by prefix of the normalised name, ignoring case and accents', async () => {
      expect((await dao.searchByName('Promoç')).map(a => a.id)).toEqual(['p1'])
      expect((await dao.searchByName('PROMO')).map(a => a.id).sort()).toEqual(['p1', 'p2'])
      expect((await dao.searchByName('atlântico'))).toEqual([]) // a prefix, not "contains"
      expect((await dao.searchByName('banco at')).map(a => a.id)).toEqual(['b1'])
    })

    it('combines with the status filter', async () => {
      expect((await dao.searchByName('promo', { status: 'draft' })).map(a => a.id)).toEqual(['p2'])
      expect(await dao.searchByName('promo', { status: 'archived' })).toEqual([])
    })

    it('finds an ad by its exact id, and only when it passes the status filter', async () => {
      await seedAd('Xk3f92LmQp0aB7cD1eF4', { internal_name: 'Outro', name_search: 'outro', status: 'paused' })
      expect((await dao.searchByName('Xk3f92LmQp0aB7cD1eF4')).map(a => a.id)).toEqual(['Xk3f92LmQp0aB7cD1eF4'])
      expect(await dao.searchByName('Xk3f92LmQp0aB7cD1eF4', { status: 'active' })).toEqual([])
    })

    it('reads nothing for a term shorter than the minimum', async () => {
      expect(await dao.searchByName('p')).toEqual([])
      expect(await dao.searchByName('  ')).toEqual([])
    })

    it('caps the number of results', async () => {
      for (let i = 0; i < 12; i++) {
        await seedAd(`z${i}`, { name_search: `zeta ${String(i).padStart(2, '0')}`, internal_name: `Zeta ${i}` })
      }
      expect(await dao.searchByName('zeta')).toHaveLength(10)
      expect(await dao.searchByName('zeta', { limit: 3 })).toHaveLength(3)
    })
  })

  describe('getStatsRange', () => {
    beforeEach(async () => {
      await seedStat('ad1', '2026-12-01', 5)
      await seedStat('ad1', '2026-12-03', 7)
      await seedStat('ad1', '2026-12-02', 6)
      await seedStat('ad1', '2026-12-10', 99)
      await seedStat('ad1', '2026-11-30', 98)
      await seedStat('ad2', '2026-12-02', 1000)
    })

    it('returns the days of one ad inside the range, oldest first', async () => {
      const rows = await dao.getStatsRange('ad1', '2026-12-01', '2026-12-03')
      expect(rows.map(r => r.day)).toEqual(['2026-12-01', '2026-12-02', '2026-12-03'])
      expect(rows.map(r => r.views)).toEqual([5, 6, 7])
      expect(rows.every(r => r.ad_id === 'ad1')).toBe(true)
    })

    it('includes both ends and is empty for a quiet range', async () => {
      expect((await dao.getStatsRange('ad1', '2026-12-10', '2026-12-10')).map(r => r.views)).toEqual([99])
      expect(await dao.getStatsRange('ad1', '2027-01-01', '2027-01-31')).toEqual([])
    })

    it('fills missing counters with 0', async () => {
      await setDoc(doc(testDb, `${STATS}/ad3_2026-12-01`), { ad_id: 'ad3', day: '2026-12-01', views: 4 })
      const [row] = await dao.getStatsRange('ad3', '2026-12-01', '2026-12-01')
      expect(row).toEqual({ ad_id: 'ad3', day: '2026-12-01', views: 4, clicks: 0, cta_clicks: 0, story_completions: 0 })
    })

    it('never reads more than 100 days', async () => {
      for (let d = 1; d <= 28; d++) {
        for (const m of ['01', '02', '03', '04']) {
          await seedStat('big', `2027-${m}-${String(d).padStart(2, '0')}`, 1)
        }
      }
      expect(await dao.getStatsRange('big', '2027-01-01', '2027-12-31')).toHaveLength(100)
    })
  })

  it('is read-only', async () => {
    await expect(dao.create({} as never)).rejects.toBeInstanceOf(AppError)
    await expect(dao.update('a', {})).rejects.toBeInstanceOf(AppError)
    await expect(dao.delete('a')).rejects.toBeInstanceOf(AppError)
  })
})
