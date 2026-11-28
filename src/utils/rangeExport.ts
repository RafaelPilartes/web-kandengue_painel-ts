export const EXPORT_PAGE_SIZE = 200
export const EXPORT_ROW_CAP = 20_000

interface Page<T> {
  data: T[]
  pagination?: { hasMore?: boolean; cursor?: string | null } | null
}

/**
 * Walks a cursor list to its end, `pageSize` rows at a time, stopping at the
 * cap. `truncated` says there was more than what came back.
 */
export async function collectAllPages<T>({
  fetchPage,
  cap = EXPORT_ROW_CAP,
  onProgress
}: {
  fetchPage: (after: string | undefined) => Promise<Page<T>>
  cap?: number
  onProgress?: (rows: number) => void
}): Promise<{ rows: T[]; truncated: boolean }> {
  const rows: T[] = []
  let after: string | undefined
  for (;;) {
    const page = await fetchPage(after)
    rows.push(...(page.data ?? []))
    onProgress?.(Math.min(rows.length, cap))
    const cursor = page.pagination?.cursor ?? undefined
    const hasMore = !!page.pagination?.hasMore && !!cursor
    if (rows.length >= cap) {
      return { rows: rows.slice(0, cap), truncated: hasMore || rows.length > cap }
    }
    if (!hasMore) return { rows, truncated: false }
    after = cursor
  }
}
