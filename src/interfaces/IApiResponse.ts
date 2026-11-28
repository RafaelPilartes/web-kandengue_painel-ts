export type paginationType = {
  limit: number | null
  /** Nº de itens NESTA página — não o total da colecção (para isso, `count()`). */
  count: number
  /** ID do último documento devolvido — passar em `after` para a página seguinte. */
  cursor?: string | null
  /** `true` se existe pelo menos mais um documento para lá desta página. */
  hasMore?: boolean
} | null

export interface ListResponseType<T> {
  data: T
  message?: string
  pagination?: paginationType
}
