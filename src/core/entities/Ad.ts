import type { FirestoreDataConverter } from 'firebase/firestore'
import type {
  AdInterface,
  AdStatsDailyInterface
} from '@rafaelpilartes/kandengue-shared/interfaces'
import { toDate } from '@/helpers/firestore'

/** Running totals the API increments in the same batch as the daily counters. */
export interface AdStatsTotal {
  views: number
  clicks: number
  cta_clicks: number
  story_completions: number
}

/** `ads/{id}` as the panel reads it: the lib shape plus what only the API writes. */
export interface AdEntity extends AdInterface {
  /** `internal_name` through the lib's name normaliser; the list searches on it. */
  name_search?: string
  stats_total: AdStatsTotal
}

/** One row of `ad_stats_daily`; `day` is a Luanda calendar day, 'YYYY-MM-DD'. */
export type AdStatsDay = AdStatsDailyInterface

const num = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0

const asDate = (value: unknown): Date | null =>
  toDate(value as Parameters<typeof toDate>[0])

export function normaliseStatsTotal(raw: unknown): AdStatsTotal {
  const source = (raw && typeof raw === 'object' ? raw : {}) as Record<
    string,
    unknown
  >
  return {
    views: num(source.views),
    clicks: num(source.clicks),
    cta_clicks: num(source.cta_clicks),
    story_completions: num(source.story_completions)
  }
}

/**
 * Turns a stored `ads` document into a complete entity: dates become `Date`,
 * a missing counter is 0 and a missing audience is the empty one, so a screen
 * never has to guard against `undefined` on the fields it always shows.
 */
export function normaliseAd(
  id: string,
  raw: Record<string, unknown>
): AdEntity {
  const startAt = asDate(raw.start_at) ?? new Date(0)
  return {
    ...(raw as unknown as AdInterface),
    id,
    audience: (raw.audience as AdInterface['audience'] | undefined) ?? {},
    text_tone: raw.text_tone === 'dark' ? 'dark' : 'light',
    priority: num(raw.priority),
    start_at: startAt,
    end_at: asDate(raw.end_at) ?? startAt,
    created_at: asDate(raw.created_at) ?? startAt,
    updated_at: asDate(raw.updated_at) ?? undefined,
    name_search:
      typeof raw.name_search === 'string' ? raw.name_search : undefined,
    stats_total: normaliseStatsTotal(raw.stats_total)
  }
}

export function normaliseStatsDay(raw: Record<string, unknown>): AdStatsDay {
  return {
    ad_id: String(raw.ad_id ?? ''),
    day: String(raw.day ?? ''),
    views: num(raw.views),
    clicks: num(raw.clicks),
    cta_clicks: num(raw.cta_clicks),
    story_completions: num(raw.story_completions)
  }
}

/** Read-only collection: `toFirestore` is never reached, kept for the contract. */
export const adConverter: FirestoreDataConverter<AdEntity> = {
  toFirestore(entity) {
    return { ...entity }
  },
  fromFirestore(snapshot, options) {
    return normaliseAd(
      snapshot.id,
      snapshot.data(options) as Record<string, unknown>
    )
  }
}
