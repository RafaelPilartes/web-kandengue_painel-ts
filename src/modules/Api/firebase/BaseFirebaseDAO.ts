import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit as fbLimit,
  startAfter,
  getCountFromServer,
  getAggregateFromServer,
  count as countAgg,
  sum,
  average,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  onSnapshot,
} from "firebase/firestore";
import type {
  CollectionReference,
  DocumentSnapshot,
  FirestoreDataConverter,
  QueryConstraint,
  QueryDocumentSnapshot,
  Query,
} from "firebase/firestore";
import { db } from "@/config/firebase.config";
import type { ListResponseType } from "@/interfaces/IApiResponse";
import {
  parseSearchTerm,
  SEARCH_PREFIX_END,
  SEARCH_MIN_LENGTH,
} from "@rafaelpilartes/kandengue-shared/functions";
import type {
  AggregateQuery,
  AggregateSpec,
  FieldPath,
  IBaseRepository,
  ListenOptions,
  QueryOptions,
} from "@/core/interfaces/IBaseRepository";
import { AppError, toAppError } from "@/domain/errors/AppError";
import { generateId } from "@/helpers/generateId";

/**
 * Sentinela de fim de intervalo para pesquisa por prefixo no Firestore.
 * Escrito como escape (e não como o caractere U+F8FF literal) porque o literal
 * é invisível e já se perdeu uma vez numa cópia entre repositórios — o que
 * degrada a pesquisa por prefixo a igualdade exacta, em silêncio.
 */
const PREFIX_END = "\uf8ff";

/**
 * Campo aceite como `searchField`: ou um campo real da entidade (`keyof T &
 * string`), ou um caminho aninhado com ponto (`driver.email`).
 *
 * O caminho aninhado NÃO é verificado contra a entidade — é uma promessa de
 * quem chama, porque `keyof` não descreve caminhos aninhados. Um campo de
 * topo continua sujeito à verificação normal, o que recusa nomes inexistentes
 * (foi isso que apanhou os bugs do lote 1) e typos.
 */
export type SearchField<T> = (keyof T & string) | `${string}.${string}`;

/**
 * Motor CRUD + realtime partilhado.
 *
 * Dois contratos que os subclasses TÊM de respeitar:
 *
 * 1. `toFirestore` do converter tem de ser identidade em forma (`{ ...entity }`).
 *    `create` usa `setDoc`, que o corre, mas `update` usa `updateDoc`, que NÃO
 *    o corre — um converter que renomeie ou achate campos escreveria formas
 *    diferentes nos dois caminhos. `create` também lhe passa um objecto simples,
 *    não uma instância: getters e métodos da entidade não estão disponíveis.
 *
 * 2. A chave do documento tem de ser igual ao campo `id` no corpo. A paginação
 *    por cursor devolve `entity.id` e volta a resolvê-lo com `doc(ref, after)`.
 *
 * Nota sobre ordenação: `orderBy` do Firestore EXCLUI documentos sem o campo.
 * A ordenação por omissão é `created_at`; uma colecção cujos documentos não o
 * tenham fica invisível em `getAll` — mas continua a ser contada por `count()`,
 * que não ordena. Colecções nessas condições declaram o seu campo no 5º
 * argumento do construtor (ver `missionProgress.dao.ts`).
 */
export abstract class BaseFirebaseDAO<
  T extends { id: string },
> implements IBaseRepository<T> {
  protected readonly ref: CollectionReference;
  protected readonly converter: FirestoreDataConverter<T>;
  protected readonly path: string;
  protected readonly idPrefix: string;
  protected readonly searchField?: SearchField<T>;
  /**
   * Campo da ordenação por omissão. `orderBy` do Firestore EXCLUI documentos
   * sem o campo, portanto uma colecção sem `created_at` fica invisível em
   * `getAll` se não declarar o seu.
   */
  protected readonly defaultOrderField: string;

  /**
   * @param path        path da colecção — sempre vindo de `firebaseCollections`
   * @param converter   fronteira Doc ↔ Entity
   * @param idPrefix    prefixo dos IDs gerados no cliente (ex.: 'veh')
   * @param searchField campo usado no prefix-search. TEM de estar gravado em
   *                    minúsculas no documento e ter índice. Um caminho com
   *                    ponto (`driver.email`) é aninhado e NÃO é verificado
   *                    contra a entidade — é uma promessa de quem chama.
   * @param defaultOrderField campo da ordenação por omissão. Só é preciso em
   *                    colecções sem `created_at` — sem ele, `getAll` devolve
   *                    vazio nessas colecções.
   */
  constructor(
    path: string,
    converter: FirestoreDataConverter<T>,
    idPrefix: string,
    searchField?: SearchField<T>,
    defaultOrderField?: keyof T & string,
  ) {
    this.path = path;
    this.converter = converter;
    this.idPrefix = idPrefix;
    this.searchField = searchField;
    this.defaultOrderField = defaultOrderField ?? "created_at";
    this.ref = collection(db, path);
  }

  /** Todos os erros do Firestore passam por aqui: contexto + código legível. */
  protected fail(op: string, err: unknown): never {
    throw toAppError(err, `[${this.path}.${op}]`);
  }

  /**
   * Fronteira Doc → Entity. Substitui a conversão automática que o SDK web
   * fazia por baixo da referência da colecção, e existe para o mesmo motor
   * correr no React Native, onde essa API não existe.
   */
  protected toEntity(snap: DocumentSnapshot | QueryDocumentSnapshot): T {
    return this.converter.fromFirestore(snap as QueryDocumentSnapshot, {});
  }

  protected equalityConstraints(filters?: Partial<T>): QueryConstraint[] {
    if (!filters) return [];
    return Object.entries(filters)
      .filter(([, value]) => value !== undefined && value !== "")
      .map(([field, value]) => where(field, "==", value));
  }

  /** True when `entity` satisfies every equality filter (dotted paths allowed). */
  protected matchesFilters(entity: T, filters?: Partial<T>): boolean {
    if (!filters) return true;
    return Object.entries(filters)
      .filter(([, value]) => value !== undefined && value !== "")
      .every(([field, value]) => {
        const actual = field
          .split(".")
          .reduce<unknown>(
            (acc, key) =>
              acc && typeof acc === "object"
                ? (acc as Record<string, unknown>)[key]
                : undefined,
            entity,
          );
        return actual === value;
      });
  }

  /** `anyOf` (where 'in'), `range` (>= / <) and `contains` (array-contains) as Firestore constraints. */
  protected clauseConstraints(q: {
    anyOf?: AggregateQuery<T>["anyOf"];
    range?: AggregateQuery<T>["range"];
    contains?: AggregateQuery<T>["contains"];
  }): QueryConstraint[] {
    const out: QueryConstraint[] = [];
    if (q.anyOf) {
      const n = q.anyOf.values.length;
      if (n < 1 || n > 30) {
        throw new AppError(
          "failed-precondition",
          `[${this.path}] anyOf precisa de 1 a 30 valores (recebeu ${n}).`,
        );
      }
      out.push(where(q.anyOf.field, "in", [...q.anyOf.values]));
    }
    if (q.range) {
      if (q.range.gte) out.push(where(q.range.field, ">=", q.range.gte));
      if (q.range.lt) out.push(where(q.range.field, "<", q.range.lt));
    }
    if (q.contains) {
      out.push(where(q.contains.field, "array-contains", q.contains.value));
    }
    return out;
  }

  protected aggregateConstraints(q?: AggregateQuery<T>): QueryConstraint[] {
    return [
      ...this.equalityConstraints(q?.filters),
      ...this.clauseConstraints(q ?? {}),
    ];
  }

  protected constraints(
    options: QueryOptions<T> | ListenOptions<T>,
  ): QueryConstraint[] {
    const constraints: QueryConstraint[] = [];

    constraints.push(...this.equalityConstraints(options.filters));
    constraints.push(...this.clauseConstraints(options));

    const term =
      "searchTerm" in options
        ? options.searchTerm?.trim().toLowerCase()
        : undefined;

    if (term) {
      if (!this.searchField) {
        throw new AppError(
          "failed-precondition",
          `[${this.path}] pesquisa pedida mas o DAO não tem searchField configurado.`,
        );
      }
      // Um range obriga o primeiro orderBy a ser no mesmo campo — por isso a
      // pesquisa ignora o orderBy pedido.
      constraints.push(orderBy(this.searchField));
      constraints.push(where(this.searchField, ">=", term));
      constraints.push(where(this.searchField, "<=", term + PREFIX_END));
    } else {
      constraints.push(
        orderBy(
          (options.orderBy as string) ?? this.defaultOrderField,
          options.orderDirection ?? "desc",
        ),
      );
    }

    return constraints;
  }

  async getAll(options: QueryOptions<T> = {}): Promise<ListResponseType<T[]>> {
    try {
      const limitValue = options.limit ?? 50;
      const base = query(this.ref, ...this.constraints(options));

      // Lê-se limit+1 para saber se há página seguinte sem uma segunda query.
      const cursorSnap = options.after
        ? await getDoc(doc(this.ref, options.after))
        : null;

      if (options.after && !cursorSnap?.exists()) {
        throw new AppError(
          "not-found",
          `[${this.path}.getAll] cursor "${options.after}" não existe — pesquisa não pode continuar.`,
        );
      }

      const paged = cursorSnap?.exists()
        ? query(base, startAfter(cursorSnap), fbLimit(limitValue + 1))
        : query(base, fbLimit(limitValue + 1));

      const snap = await getDocs(paged);
      const hasMore = snap.docs.length > limitValue;
      const docs = hasMore ? snap.docs.slice(0, limitValue) : snap.docs;
      const data = docs.map((d) => this.toEntity(d));

      return {
        data,
        pagination: {
          limit: limitValue,
          count: data.length,
          cursor: data.length ? data[data.length - 1].id : null,
          hasMore,
        },
      };
    } catch (err) {
      this.fail("getAll", err);
    }
  }

  async getById(id: string): Promise<T | null> {
    try {
      const snap = await getDoc(doc(this.ref, id));
      return snap.exists() ? this.toEntity(snap) : null;
    } catch (err) {
      this.fail("getById", err);
    }
  }

  async getAllByField(
    field: FieldPath<T>,
    value: unknown,
    options: Omit<QueryOptions<T>, "filters"> = {},
  ): Promise<ListResponseType<T[]>> {
    return this.getAll({
      ...options,
      filters: { [field]: value } as Partial<T>,
    });
  }

  async getOneByField(field: FieldPath<T>, value: unknown): Promise<T | null> {
    try {
      const snap = await getDocs(
        query(this.ref, where(field as string, "==", value), fbLimit(1)),
      );
      return snap.empty ? null : this.toEntity(snap.docs[0]);
    } catch (err) {
      this.fail("getOneByField", err);
    }
  }

  /** Conta sem ordenar — inclui documentos que `getAll` esconde por lhes
   *  faltar o campo de ordenação. Ver o doc comment da classe. */
  async count(q?: AggregateQuery<T>): Promise<number> {
    try {
      return (
        await getCountFromServer(
          query(this.ref, ...this.aggregateConstraints(q)),
        )
      ).data().count;
    } catch (err) {
      this.fail("count", err);
    }
  }

  async aggregate<K extends string>(
    q: AggregateQuery<T>,
    spec: AggregateSpec<K>,
  ): Promise<Record<K, number>> {
    try {
      const keys = Object.keys(spec) as K[];
      if (keys.length > 5) {
        throw new AppError(
          "failed-precondition",
          `[${this.path}.aggregate] no máximo 5 agregados por chamada (recebeu ${keys.length}).`,
        );
      }
      const fields = Object.fromEntries(
        keys.map((k) => {
          const s = spec[k];
          return [
            k,
            s.op === "count"
              ? countAgg()
              : s.op === "sum"
                ? sum(s.field)
                : average(s.field),
          ];
        }),
      );
      // ⚠️ One aggregation PER key. Together, Firestore only counts (and sums)
      // the documents that have EVERY summed field, and it needs one composite
      // index with all of them: in production four panel totals failed with
      // FAILED_PRECONDITION, and the driver totals counted 4 of 5 rides. The
      // emulator shows neither, so the unit test pins it.
      const base = query(this.ref, ...this.aggregateConstraints(q));
      const values = await Promise.all(
        keys.map(async (k) => {
          const snap = await getAggregateFromServer(base, {
            [k]: (fields as Record<string, unknown>)[k],
          } as never);
          return (snap.data() as Record<string, number | null>)[k] ?? 0;
        }),
      );
      return Object.fromEntries(keys.map((k, i) => [k, values[i]])) as Record<
        K,
        number
      >;
    } catch (err) {
      this.fail("aggregate", err);
    }
  }

  /**
   * Exact-id hit first, then prefix hits on the normalised `search.*` field,
   * deduped by id. Below SEARCH_MIN_LENGTH nothing is queried.
   */
  async search(
    term: string,
    opts: { filters?: Partial<T>; limit?: number } = {},
  ): Promise<T[]> {
    try {
      if (term.trim().length < SEARCH_MIN_LENGTH) return [];
      const p = parseSearchTerm(term);
      const prefix = p.prefix;
      const [byId, byPrefix] = await Promise.all([
        p.kind === "id" ? this.getById(p.value) : Promise.resolve(null),
        prefix
          ? getDocs(
              query(
                this.ref,
                ...this.equalityConstraints(opts.filters),
                orderBy(`search.${prefix.field}`),
                where(`search.${prefix.field}`, ">=", prefix.value),
                where(
                  `search.${prefix.field}`,
                  "<=",
                  prefix.value + SEARCH_PREFIX_END,
                ),
                fbLimit(opts.limit ?? 10),
              ),
            ).then((s) => s.docs.map((d) => this.toEntity(d)))
          : Promise.resolve([] as T[]),
      ]);
      const seen = new Set<string>();
      // The id hit is read by id, so it never went through the equality
      // filters the prefix query applied: drop it when it falls outside them.
      const idHit = byId && this.matchesFilters(byId, opts.filters) ? byId : null;
      return [...(idHit ? [idHit] : []), ...byPrefix].filter((e) =>
        seen.has(e.id) ? false : (seen.add(e.id), true),
      );
    } catch (err) {
      this.fail("search", err);
    }
  }

  async create(
    data: Omit<T, "id" | "created_at" | "updated_at">,
    id?: string,
  ): Promise<T> {
    try {
      const newId = id ?? generateId(this.idPrefix);

      await setDoc(doc(this.ref, newId), {
        ...(data as object),
        id: newId,
        created_at: serverTimestamp(),
        updated_at: null,
      } as unknown as T);

      // Read-back: devolve o que ficou realmente gravado (com o created_at do
      // servidor resolvido), não uma reconstrução optimista que diverge.
      const created = await this.getById(newId);
      if (!created) {
        this.fail(
          "create",
          new AppError("not-found", "documento não encontrado após criação"),
        );
      }
      return created;
    } catch (err) {
      this.fail("create", err);
    }
  }

  async update(id: string, data: Partial<T>): Promise<T> {
    try {
      // `id` e `created_at` são imutáveis: descartados em silêncio.
      const rest = { ...(data as Record<string, unknown>) };
      delete rest.id;
      delete rest.created_at;

      await updateDoc(doc(this.ref, id), {
        ...rest,
        updated_at: serverTimestamp(),
      });

      const updated = await this.getById(id);
      if (!updated) {
        this.fail(
          "update",
          new AppError("not-found", "documento não encontrado após update"),
        );
      }
      return updated;
    } catch (err) {
      this.fail("update", err);
    }
  }

  async delete(id: string): Promise<void> {
    try {
      await deleteDoc(doc(this.ref, id));
    } catch (err) {
      this.fail("delete", err);
    }
  }

  /**
   * Um listener sem `onError` morrer em silêncio é caríssimo de diagnosticar:
   * a UI só pára de actualizar. Sem handler, pelo menos regista.
   */
  protected onListenError(
    op: string,
    err: unknown,
    onError?: (err: Error) => void,
  ): void {
    const appError = toAppError(err, `[${this.path}.${op}]`);
    if (onError) {
      onError(appError);
      return;
    }
    // O contexto deixou de ir dentro da `message` — essa é para o
    // utilizador. Aqui, que é registo, vai à frente.
    console.error(
      `${appError.context ?? ""} ${appError.message}`.trim(),
      appError,
    );
  }

  listenById(
    id: string,
    onUpdate: (data: T | null) => void,
    onError?: (err: Error) => void,
  ): () => void {
    return onSnapshot(
      doc(this.ref, id),
      (snap) => onUpdate(snap.exists() ? this.toEntity(snap) : null),
      (err) => this.onListenError("listenById", err, onError),
    );
  }

  listenAll(
    onUpdate: (data: T[]) => void,
    onError?: (err: Error) => void,
    options: ListenOptions<T> = {},
  ): () => void {
    // Limite por omissão: um listener sem travão lê a colecção inteira a cada
    // alteração e paga 1 leitura por documento.
    const limitValue = options.limit ?? 50;
    const q: Query = query(
      this.ref,
      ...this.constraints(options),
      fbLimit(limitValue),
    );

    return onSnapshot(
      q,
      // Os documentos vêm no próprio snapshot — nunca re-fazer a query aqui.
      (snap) => onUpdate(snap.docs.map((d) => this.toEntity(d))),
      (err) => this.onListenError("listenAll", err, onError),
    );
  }

  listenAllByField(
    field: FieldPath<T>,
    value: unknown,
    onUpdate: (data: T[]) => void,
    onError?: (err: Error) => void,
    options: Omit<ListenOptions<T>, "filters"> = {},
  ): () => void {
    return this.listenAll(onUpdate, onError, {
      ...options,
      filters: { [field]: value } as Partial<T>,
    });
  }
}
