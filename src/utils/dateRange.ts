/** A half-open date range `[gte, lt)` on one field, as the DAO takes it. */
export interface DateRange {
  field: string
  gte?: Date
  lt?: Date
}

/** The range as numbers, so a query key does not change with every render. */
export function rangeKey(range?: DateRange) {
  return range
    ? [range.field, range.gte?.getTime(), range.lt?.getTime()]
    : undefined
}
