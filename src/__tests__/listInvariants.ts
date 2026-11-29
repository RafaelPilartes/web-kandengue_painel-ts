import { readdirSync, readFileSync, type Dirent } from 'node:fs'
import { join, relative } from 'node:path'

/*
 * ── Pure source-reading engine behind `listInvariantsSource.test.ts` ──
 *
 * Enforces CLAUDE.md "Listas, pesquisa e totais": lists are read by cursor
 * and always with a `limit`, never by offset or page number; totals come
 * from the server (`count()`/`aggregate()`/`metrics_daily`), never from
 * `.length`/`reduce` over a loaded list; real-time listeners are bounded.
 *
 * NOT SHARED ACROSS REPOSITORIES. This is a port of the passenger/driver
 * engine (`rn-expo-native-kandengue-ts/src/__tests__/listInvariants.ts`),
 * copied here because the panel is not part of `shared-ui.json`/`sync:ui`.
 * The rule ids L1-L5 are IDENTICAL on purpose: a reader moving between the
 * three guards finds the same rule under the same name. When a rule changes
 * in one repository, change it in the others in the same round. Adapted for
 * the web SDK (`firebase/firestore`) and the panel's patterns; the panel
 * keeps its own exceptions in `listInvariants.exceptions.ts`.
 * Everything is plain text matching on comment-stripped source -- nothing is
 * imported or rendered.
 *
 * Rules and heuristics
 * --------------------
 * L1 unbounded read. (a) `getDocs(X)`: X is a query expression, or an
 *    identifier whose assignments in the same file are followed; a violation
 *    when it builds on `query(`/`collection(`/`.where(` and no `limit(` /
 *    `fbLimit(` / `limitToLast(` appears in it. (b) a call to a DAO list read
 *    (`getAll(`, `getAllByField(`, `listUsagesPage(`, ... see
 *    DAO_READ) with no `limit` in its arguments. (c) a limit above
 *    LARGE_LIMIT (200): at the definition of a `const *_LIMIT/CAP/MAX/SIZE =
 *    <n>` (so an imported constant is seen where it is written), and at a
 *    use site written as a literal or a same-file constant of another name.
 *    A "limit" of 5000 is a read of everything. (d) a `useEffect` that
 *    drains a cursor list (`hasNextPage`/`hasMore` + `fetchNextPage`/
 *    `loadMore` in the same effect): the list is read to the end. REST list
 *    calls (`ApiRepository.*`, `apiClient.get('/...')`) are OUT of scope for
 *    L1(a)-(c): the API bounds them server-side (cursor + capped `limit`);
 *    only L1(d) sees how the panel consumes them.
 * L2 offset pagination: `offsetToCursor`, `offset:` (unless typed as a
 *    number), `page * pageSize`, `(page - 1) *`, `startAt(`, `.slice(`
 *    used as paging (`.slice(page * n`, `.slice(start, start + pageSize`).
 * L3 page numbers: `currentPage`, `totalPages`, `pageNumber`, `pageIndex`,
 *    `docsPerPage`, `rowsPerPage`, `setPage(`, `setCurrentPage(`,
 *    `<Pagination`.
 * L4 client totals over a loaded list: (a) `{list.length}` as JSX text (not a
 *    prop value); (b) `.reduce(` on a list-named receiver adding values
 *    (`+`); (c) an assignment/property named `*total*`/`*count*`/`*sum*`
 *    whose value is `.length` of a list-named variable. A "list name" ends in
 *    rides/transactions/items/data/pages/earnings/notifications/missions/...
 *    (see LIST_NAME below); (d) `<list>.filter(...).length`, a count taken
 *    over what is loaded.
 * L5 unbounded listener: `onSnapshot(X)` as L1(a); a call to a DAO listener
 *    (`listen*All*(`, `listen*ByField(`) with no `limit` in its arguments.
 *
 * Pass-through: a DAO call whose arguments contain `options`/`opts` is a
 * wrapper layer forwarding the caller's options; the real call site (where
 * the object literal is written) is the one checked. A definition (a method
 * header followed by `:` or `{`) is never a call.
 *
 * Known blind spots (by design, to keep false positives low)
 * ---------------------------------------------------------
 * - A query held in a variable that is a function PARAMETER or comes from
 *   another file is not followed (assignments are only resolved in-file).
 * - A limit added in a different statement than the `getDocs`/`onSnapshot`
 *   call but on the same variable IS seen; one hidden behind a helper
 *   function (`withLimit(q)`) is not -- write it in the query.
 * - L4 only knows list-ish NAMES: `const x = fetched.length` with an
 *   unlisted name, a total computed in another file and passed down, or a
 *   total built from `Object.values(...)` are invisible. A displayed
 *   `.length` of a bounded feed is a legitimate exception, not a bug.
 * - L4(b) needs `+` in the reduce body: `Math.max`/`sum += ` forms differ.
 * - Renamed destructuring of a DAO method matches only if the new name still
 *   starts with `getAll`/`listen` (or is one of DAO_READ).
 * - Strings: a `limit` word inside a string literal inside the query counts
 *   as a limit. Comments are stripped before matching.
 * - REST reads are not looked at at all (see L1): a REST list asking for a
 *   large `limit` is only seen through L1(c) on `{ limit: N }` objects, not
 *   through a URL query string. A limit constant NOT named *_LIMIT/CAP/MAX/
 *   SIZE and imported from another file is not resolved.
 * - L1(d) needs the drain to be inside one `useEffect`; a `while` loop over
 *   `fetchNextPage` in a plain async function is invisible.
 * - Constant lists rendered from the code (status chips, option arrays) are
 *   not data reads; the guard does not look at them.
 */

// ───────────────────────── comment stripping ─────────────────────────

/**
 * Blanks out `//...` and `/* ... *\/` comments, replacing their characters
 * with spaces (newlines kept as newlines) so every later regex/line-number
 * computation still lines up with the ORIGINAL file -- a prose comment
 * mentioning `.value`, `flex-1` or `p-safe` as an example must never be
 * mistaken for the code it is describing. Strings and template literals are
 * tracked so a `//` or `/*` inside one (e.g. a URL) is left alone.
 */
export function stripComments(source: string): string {
  let out = ''
  let i = 0
  let quote: '"' | "'" | '`' | null = null
  const len = source.length

  while (i < len) {
    const c = source[i]
    if (quote) {
      out += c
      if (c === quote && source[i - 1] !== '\\') quote = null
      i++
      continue
    }
    if (c === '"' || c === "'" || c === '`') {
      quote = c
      out += c
      i++
      continue
    }
    if (c === '/' && source[i + 1] === '/') {
      while (i < len && source[i] !== '\n') {
        out += ' '
        i++
      }
      continue
    }
    if (c === '/' && source[i + 1] === '*') {
      out += '  '
      i += 2
      while (i < len && !(source[i] === '*' && source[i + 1] === '/')) {
        out += source[i] === '\n' ? '\n' : ' '
        i++
      }
      if (i < len) {
        out += '  '
        i += 2
      }
      continue
    }
    out += c
    i++
  }

  return out
}

export type ListRule = 'L1' | 'L2' | 'L3' | 'L4' | 'L5'

export interface ListFinding {
  rule: ListRule
  /** Path relative to `src/`, with forward slashes. */
  file: string
  line: number
  /** The matched statement, trimmed to one short line. */
  text: string
}

export interface ListException {
  rule: ListRule
  /** Path relative to `src/`. */
  file: string
  /** Optional: only findings whose text contains this string are excepted. */
  match?: string
  reason: string
}

const LIMIT_RE = /\b(?:limit|fbLimit|limitToLast)\s*\(|\blimit\s*:/
const QUERY_RE = /\bquery\s*\(|\bcollection\s*\(|\.where\s*\(|\bcollectionGroup\s*\(/
/**
 * A `limit` above this needs a written reason (the old finance ledger asked
 * for 5000 rows). 200 is the largest page the API serves and the export page
 * size; the standard screen page is 20-50.
 */
const LARGE_LIMIT = 200
/** DAO list reads whose call sites must carry a limit (L1(b)); `listen*` is L5. */
const DAO_READ = '(?:getAll(?:ByField)?|list\\w*Page)'
const OPTIONS_RE = /\b(?:options|opts)\b/
/**
 * A "list name": a whole word (`rides`) or the last camelCase word of a
 * longer name (`activeRides`). Never the tail of a word -- `permissions` must
 * not match `missions`. Matched case-sensitively for that reason.
 */
const LIST_WORDS = ['rides', 'transactions', 'items', 'data', 'pages', 'earnings', 'notifications', 'missions', 'vehicles', 'requests', 'complaints', 'users', 'drivers', 'wallets', 'topups', 'messages', 'results', 'records', 'rows', 'tasks', 'projects', 'admins', 'passengers', 'logs', 'withdrawals', 'promotions', 'documents']
const LIST_NAME = `(?:\\b(?:${LIST_WORDS.join('|')})|(?:${LIST_WORDS.map(w => w[0].toUpperCase() + w.slice(1)).join('|')}))`

// ───────────────────────── text helpers ─────────────────────────

function lineOf(text: string, index: number): number {
  let n = 1
  for (let i = 0; i < index; i++) if (text[i] === '\n') n++
  return n
}

/** Index just after the paren that closes the one at `open`, or -1. */
function closeOf(text: string, open: number): number {
  let depth = 0
  let quote: string | null = null
  for (let i = open; i < text.length; i++) {
    const c = text[i]
    if (quote) {
      if (c === quote && text[i - 1] !== '\\') quote = null
      continue
    }
    if (c === '"' || c === "'" || c === '`') quote = c
    else if (c === '(') depth++
    else if (c === ')') {
      depth--
      if (depth === 0) return i + 1
    }
  }
  return -1
}

/** First top-level argument of the text between a call's parens. */
function firstArg(args: string): string {
  let depth = 0
  for (let i = 0; i < args.length; i++) {
    const c = args[i]
    if (c === '(' || c === '[' || c === '{') depth++
    else if (c === ')' || c === ']' || c === '}') depth--
    else if (c === ',' && depth === 0) return args.slice(0, i).trim()
  }
  return args.trim()
}

/** Every right-hand side assigned to `name` in the file (`const q = ...`, `q = query(q, ...)`). */
function assignmentsOf(text: string, name: string): string[] {
  const out: string[] = []
  const re = new RegExp(`(?<![\\w.])${name}\\s*(?::[^=\\n]+)?=(?!=)\\s*`, 'g')
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    let depth = 0
    let i = m.index + m[0].length
    const start = i
    for (; i < text.length; i++) {
      const c = text[i]
      if (c === '(' || c === '[' || c === '{') depth++
      else if (c === ')' || c === ']' || c === '}') {
        if (depth === 0) break
        depth--
      } else if (depth === 0 && c === ';') break
      else if (depth === 0 && c === '\n') {
        const next = text.slice(i + 1).match(/^\s*(\S)/)
        if (!next || !/[.?:]/.test(next[1])) break
      }
    }
    out.push(text.slice(start, i))
  }
  return out
}

/** For a `getDocs`/`onSnapshot` first argument: 'unbounded' when it is a query without a limit. */
function queryVerdict(text: string, arg: string): 'ok' | 'unbounded' {
  if (/^doc\s*\(/.test(arg) || /\.doc\s*\(/.test(arg)) return 'ok'
  if (QUERY_RE.test(arg) || /^this\.\w*ref\w*$/i.test(arg)) return LIMIT_RE.test(arg) ? 'ok' : 'unbounded'
  if (/^[A-Za-z_$][\w$]*$/.test(arg)) {
    const rhs = assignmentsOf(text, arg)
    if (rhs.length === 0) return 'ok' // parameter or imported: blind spot
    const all = rhs.join('\n')
    if (!QUERY_RE.test(all)) return 'ok'
    return LIMIT_RE.test(all) ? 'ok' : 'unbounded'
  }
  return 'ok'
}

// ───────────────────────── the rules ─────────────────────────

/** Findings for one file's source text (comments are stripped here). */
export function findListViolations(source: string, file = '<inline>'): ListFinding[] {
  const text = stripComments(source)
  const findings: ListFinding[] = []
  const add = (rule: ListRule, index: number, len = 0): void => {
    const line = lineOf(text, index)
    const full = text.split('\n')[line - 1] ?? ''
    const frag = len ? text.slice(index, index + len).replace(/\s+/g, ' ') : full
    findings.push({ rule, file, line, text: frag.trim().slice(0, 110) })
  }

  // L1(a) / L5(a): getDocs / onSnapshot over a query without a limit
  for (const m of text.matchAll(/\b(getDocs|onSnapshot)\s*\(/g)) {
    const open = m.index! + m[0].length - 1
    const end = closeOf(text, open)
    if (end < 0) continue
    const arg = firstArg(text.slice(open + 1, end - 1))
    if (queryVerdict(text, arg) === 'unbounded') add(m[1] === 'getDocs' ? 'L1' : 'L5', m.index!, m[0].length + arg.length)
  }

  // L1(c): a limit above LARGE_LIMIT. At the definition of a limit-named
  // constant (`PICKUPS_LIMIT = 500`, also when it is imported elsewhere), and
  // at a use site written as a literal or a same-file constant of any name.
  for (const m of text.matchAll(/\bconst\s+([A-Z][A-Z0-9_]*(?:LIMIT|CAP|MAX|SIZE)[A-Z0-9_]*)\s*(?::[^=\n]+)?=\s*(\d[\d_]*)\s*(?:[;\n]|$)/g)) {
    if (Number(m[2].replace(/_/g, '')) > LARGE_LIMIT) add('L1', m.index!, m[0].trim().length)
  }
  for (const m of text.matchAll(/\b(?:limit\s*:\s*|(?:limit|fbLimit|limitToLast)\s*\(\s*)([\w$]+)/g)) {
    let n = Number(m[1].replace(/_/g, ''))
    if (Number.isNaN(n)) {
      if (/(?:LIMIT|CAP|MAX|SIZE)/.test(m[1])) continue // checked at its definition
      const def = text.match(new RegExp(`\\bconst\\s+${m[1]}\\s*(?::[^=\\n]+)?=\\s*(\\d[\\d_]*)\\s*(?:[;\\n]|$)`))
      n = def ? Number(def[1].replace(/_/g, '')) : 0
    }
    if (n > LARGE_LIMIT) add('L1', m.index!, m[0].length)
  }

  // L1(d): an effect that drains a cursor list to the end
  for (const m of text.matchAll(/\buseEffect\s*\(/g)) {
    const open = m.index! + m[0].length - 1
    const end = closeOf(text, open)
    if (end < 0) continue
    const body = text.slice(open, end)
    if (/\b(?:hasNextPage|hasMore)\b/.test(body) && /\b(?:fetchNextPage|loadMore)\s*\(/.test(body)) add('L1', m.index!, 40)
  }

  // L1(b) / L5(b): DAO list reads and listeners called without a limit
  for (const m of text.matchAll(new RegExp(`\\b(${DAO_READ}|listen\\w*(?:All|ByField)\\w*)\\s*\\(`, 'g'))) {
    const open = m.index! + m[0].length - 1
    const end = closeOf(text, open)
    if (end < 0) continue
    if (/^\s*[:{]/.test(text.slice(end))) continue // method definition
    if (/\b(?:async|function)\s+$/.test(text.slice(Math.max(0, m.index! - 12), m.index!))) continue
    const args = text.slice(open + 1, end - 1)
    if (LIMIT_RE.test(args) || /\blimit\b/.test(args) || OPTIONS_RE.test(args)) continue
    add(m[1].startsWith('listen') ? 'L5' : 'L1', m.index!, m[0].length)
  }

  // L2: offset pagination
  const l2: RegExp[] = [
    /\boffsetToCursor\b/g,
    /\boffset\s*:(?!\s*number\b)/g,
    /\b(?:page|currentPage)\s*\*\s*(?:pageSize|limit|perPage|PAGE_SIZE|docsPerPage|rowsPerPage)\b/g,
    /\(\s*page\s*-\s*1\s*\)\s*\*/g,
    /\bstartAt\s*\(/g,
    /\.slice\s*\(\s*\(?\s*(?:page|currentPage)\b/g,
    /\.slice\s*\(\s*\w+\s*,\s*\w+\s*\+\s*(?:pageSize|perPage|PAGE_SIZE|rowsPerPage|docsPerPage)\b/g
  ]
  for (const re of l2) for (const m of text.matchAll(re)) add('L2', m.index!)

  // L3: page numbers
  for (const m of text.matchAll(/\b(?:currentPage|totalPages|pageNumber|pageIndex|docsPerPage|rowsPerPage)\b|\b(?:setPage|setCurrentPage)\s*\(|<Pagination\b/g)) add('L3', m.index!)

  // L4(a): `{list.length}` shown as JSX text (not `prop={list.length}`)
  for (const m of text.matchAll(new RegExp(`(?<![=\\w$])\\{\\s*[\\w.?]*${LIST_NAME}\\s*\\.length\\s*\\}`, 'g'))) {
    add('L4', m.index!, m[0].length)
  }
  // L4(b): reduce summing over a list-named receiver
  for (const m of text.matchAll(/\.reduce\s*\(/g)) {
    const open = m.index! + m[0].length - 1
    const end = closeOf(text, open)
    const body = end < 0 ? '' : text.slice(open, end)
    const recv = text.slice(Math.max(0, m.index! - 50), m.index!)
    if (new RegExp(`${LIST_NAME}\\W*$`).test(recv) && /\+/.test(body)) add('L4', m.index!, 60)
  }
  // L4(c): total/count/sum assigned from `.length` of a list-named variable
  for (const m of text.matchAll(
    new RegExp(`\\b\\w*(?:[Tt]otal|[Cc]ount|[Ss]um)(?!\\w*Requirements)\\w*\\s*[:=]\\s*(?!\\{)[^=;\\n]*\\b\\w*${LIST_NAME}\\b[^;\\n]*\\.length\\b`, 'g')
  )) {
    add('L4', m.index!)
  }

  // L4(d): `<list>.filter(...).length` -- a count taken over what is loaded
  for (const m of text.matchAll(new RegExp(`${LIST_NAME}\\s*\\.filter\\s*\\(`, 'g'))) {
    const open = m.index! + m[0].length - 1
    const end = closeOf(text, open)
    if (end >= 0 && /^\s*\.length\b/.test(text.slice(end))) add('L4', m.index!, end - m.index! + 8)
  }

  return findings
}

// ───────────────────────── scanning ─────────────────────────

/** Every `src/**` `.ts`/`.tsx` except tests, `.d.ts`, the guard's own files and `src/test/` (emulator helpers, not production code). */
export function listGuardedFiles(srcDir: string): string[] {
  const files: string[] = []
  const walk = (dir: string): void => {
    let entries: Dirent[]
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      if (entry.name === '__tests__' || (dir === srcDir && entry.name === 'test')) continue
      const full = join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (/\.tsx?$/.test(entry.name) && !/\.(test|d)\.tsx?$/.test(entry.name)) files.push(full)
    }
  }
  walk(srcDir)
  return files
}

export function scanListInvariants(srcDir: string): ListFinding[] {
  const out: ListFinding[] = []
  for (const path of listGuardedFiles(srcDir)) {
    const rel = relative(srcDir, path).split('\\').join('/')
    out.push(...findListViolations(readFileSync(path, 'utf8'), rel))
  }
  return out
}

/**
 * Splits findings into the ones still to fix and the exceptions that matched
 * nothing (a stale exception fails the test: the list only shrinks).
 */
export function applyListExceptions(
  findings: ListFinding[],
  exceptions: ListException[]
): { remaining: ListFinding[]; unused: ListException[] } {
  const used = new Set<ListException>()
  const remaining = findings.filter(f => {
    let excepted = false
    for (const ex of exceptions) {
      if (ex.rule === f.rule && ex.file === f.file && (!ex.match || f.text.includes(ex.match))) {
        used.add(ex)
        excepted = true
      }
    }
    return !excepted
  })
  return { remaining, unused: exceptions.filter(e => !used.has(e)) }
}
