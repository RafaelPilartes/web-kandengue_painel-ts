import type { ListResponseType } from '@/interfaces/IApiResponse'

/**
 * Campo aceite numa query por igualdade: um campo real da entidade, ou um
 * caminho aninhado com ponto (`user.id`, `driver.email`).
 *
 * O Firestore aceita ambos em `where`, mas `keyof T` só descreve o primeiro —
 * e o painel usa mesmo caminhos aninhados (ver `DriverDetails.tsx`). O caminho
 * com ponto não é verificado contra a entidade; um nome de topo continua a ser.
 */
export type FieldPath<T> = (keyof T & string) | `${string}.${string}`

export interface AnyOfClause {
  field: string
  values: readonly unknown[]
}

export interface RangeClause {
  field: string
  gte?: Date
  lt?: Date
}

/** SDK-free query shape shared by `count` and `aggregate`. */
export interface AggregateQuery<T> {
  /** Equality, same semantics as `getAll` filters (dotted paths supported). */
  filters?: Partial<T>
  /** `in`, 1..30 values (throws otherwise). */
  anyOf?: AnyOfClause
  range?: RangeClause
  /** `array-contains`: the array `field` holds `value` (one clause only). */
  contains?: ContainsClause
}

/** `array-contains` on an array field: the field holds `value`. */
export interface ContainsClause {
  field: string
  value: string
}

export type AggregateSpec<K extends string> = Record<
  K,
  { op: 'count' } | { op: 'sum' | 'average'; field: string }
>

export interface QueryOptions<T> {
  /** Máximo de documentos a devolver. Omisso: 50. */
  limit?: number
  /** Cursor: ID do último documento da página anterior. */
  after?: string | null
  /**
   * Campo de ordenação. Omisso: `created_at`. `'__name__'` ordena pelo ID do
   * documento, que existe sempre: nenhum documento fica de fora por lhe faltar
   * um campo.
   */
  orderBy?: keyof T | '__name__'
  /** Ignorado quando `searchTerm` está presente: o range de prefixo obriga o
   *  primeiro `orderBy` a ser no `searchField`, em ascendente. */
  orderDirection?: 'asc' | 'desc'
  /** Filtros de igualdade. Valores `undefined` ou `''` são ignorados. */
  filters?: Partial<T>
  /** Pesquisa por prefixo sobre o `searchField` do DAO. */
  searchTerm?: string
  /** `in` filter: 1..30 values (Firestore limit). */
  anyOf?: AnyOfClause
  /** Half-open date range `[gte, lt)` on one field. */
  range?: RangeClause
  /** `array-contains`: the array `field` holds `value` (one clause only). */
  contains?: ContainsClause
}

export interface ListenOptions<T> {
  limit?: number
  anyOf?: AnyOfClause
  range?: RangeClause
  orderBy?: keyof T
  orderDirection?: 'asc' | 'desc'
  filters?: Partial<T>
}

/**
 * Contrato único de acesso a dados. `T` é sempre a **Entity** — a conversão
 * Doc→Entity é responsabilidade do converter, dentro do DAO.
 *
 * Todos os métodos `listen*` devolvem a função de unsubscribe.
 */
export interface IBaseRepository<T extends { id: string }> {
  // ---- Leitura ----
  getAll(options?: QueryOptions<T>): Promise<ListResponseType<T[]>>
  getById(id: string): Promise<T | null>
  getAllByField(
    field: FieldPath<T>,
    value: unknown,
    options?: Omit<QueryOptions<T>, 'filters'>
  ): Promise<ListResponseType<T[]>>
  getOneByField(field: FieldPath<T>, value: unknown): Promise<T | null>
  count(q?: AggregateQuery<T>): Promise<number>
  /** At most 5 aggregates per call; null results become 0. */
  aggregate<K extends string>(
    q: AggregateQuery<T>,
    spec: AggregateSpec<K>
  ): Promise<Record<K, number>>
  /** Prefix/id search over the normalised `search.*` fields. */
  search(
    term: string,
    opts?: { filters?: Partial<T>; limit?: number }
  ): Promise<T[]>

  // ---- Escrita ----
  create(
    data: Omit<T, 'id' | 'created_at' | 'updated_at'>,
    id?: string
  ): Promise<T>
  update(id: string, data: Partial<T>): Promise<T>
  delete(id: string): Promise<void>

  // ---- Realtime ----
  listenById(
    id: string,
    onUpdate: (data: T | null) => void,
    onError?: (err: Error) => void
  ): () => void

  listenAll(
    onUpdate: (data: T[]) => void,
    onError?: (err: Error) => void,
    options?: ListenOptions<T>
  ): () => void

  listenAllByField(
    field: FieldPath<T>,
    value: unknown,
    onUpdate: (data: T[]) => void,
    onError?: (err: Error) => void,
    options?: Omit<ListenOptions<T>, 'filters'>
  ): () => void
}
