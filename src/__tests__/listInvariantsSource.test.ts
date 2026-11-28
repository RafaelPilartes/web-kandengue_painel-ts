import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { applyListExceptions, findListViolations, scanListInvariants, type ListRule } from './listInvariants'
import { LIST_EXCEPTIONS } from './listInvariants.exceptions'

/*
 * Source guard for CLAUDE.md "Listas, pesquisa e totais": every list read has
 * a `limit`, no offset or page numbers, no client-side totals over a loaded
 * list, every listener bounded. Reads `src/**` as text (see listInvariants.ts
 * for the heuristics and blind spots). Exceptions live in
 * `listInvariants.exceptions.ts` and must still match something.
 * Port of the apps' guard; rule ids L1-L5 are identical across repositories.
 */

const rules = (source: string): ListRule[] => findListViolations(source).map(f => f.rule)

describe('list rules source guard', () => {
  const scan = applyListExceptions(scanListInvariants(join(__dirname, '..')), LIST_EXCEPTIONS)

  it('no list read, total or listener breaks the rules', () => {
    expect(scan.remaining.map(f => `${f.rule} ${f.file}:${f.line} ${f.text}`)).toEqual([])
  })

  it('every exception still matches something (the list only shrinks)', () => {
    expect(scan.unused.map(e => `${e.rule} ${e.file} ${e.match ?? ''}`)).toEqual([])
  })

  it('every exception has a reason', () => {
    for (const e of LIST_EXCEPTIONS) expect(e.reason.trim().length, `${e.rule} ${e.file}`).toBeGreaterThan(10)
  })

  it('an exception without a match, or without a reason, is detected', () => {
    const finding = { rule: 'L1' as const, file: 'a.ts', line: 1, text: 'getDocs(q)' }
    const { remaining, unused } = applyListExceptions(
      [finding],
      [
        { rule: 'L1', file: 'a.ts', match: 'nope', reason: 'does not match' },
        { rule: 'L2', file: 'a.ts', reason: 'other rule' }
      ]
    )
    expect(remaining).toEqual([finding])
    expect(unused).toHaveLength(2)
    expect(applyListExceptions([finding], [{ rule: 'L1', file: 'a.ts', match: 'getDocs', reason: 'x' }]).remaining).toEqual([])
  })

  describe('L1 unbounded read', () => {
    it('flags getDocs over a query without a limit', () => {
      expect(rules("const s = await getDocs(query(collection(db, 'rides'), where('a', '==', 1)))")).toEqual(['L1'])
    })
    it('flags a query held in a variable without a limit', () => {
      expect(rules("const q = query(collection(db, 'x'), orderBy('t'))\nconst s = await getDocs(q)")).toEqual(['L1'])
    })
    it('accepts a limit inline, via fbLimit, or added to the variable later', () => {
      expect(rules("getDocs(query(collection(db, 'x'), limit(20)))")).toEqual([])
      expect(rules('getDocs(query(this.ref, fbLimit(1)))')).toEqual([])
      expect(rules("let q = query(collection(db, 'x'))\nq = query(q, limit(5))\nawait getDocs(q)")).toEqual([])
    })
    it('ignores a parameter query and single-document reads', () => {
      expect(rules('const s = await getDocs(q)')).toEqual([])
      expect(rules('const s = await getDocs(doc(db, "a", id))')).toEqual([])
    })
    it('flags a DAO getAll / getAllByField / listUsagesPage without a limit', () => {
      expect(rules("dao.getAll({ orderBy: 'created_at' })")).toEqual(['L1'])
      expect(rules("dao.getAllByField('status', 'idle')")).toEqual(['L1'])
      expect(rules("promotionDAO.listUsagesPage('RAFAEL11', { after })")).toEqual(['L1'])
    })
    it('accepts a DAO read with a limit, a limit parameter, or a pass-through', () => {
      expect(rules('dao.getAll({ limit: 20 })')).toEqual([])
      expect(rules("promotionDAO.listUsagesPage('X', { limit: 20, after })")).toEqual([])
      expect(rules('this.repository.getAll({ filters, limit })')).toEqual([])
      expect(rules('this.repository.getAll(options)')).toEqual([])
    })
    it('does not mistake a method definition for a read', () => {
      expect(rules('  async getAll(options: Opts): Promise<Page> {')).toEqual([])
      expect(rules('  getAll(options: Opts): Promise<Page> {')).toEqual([])
    })
    it('flags a limit above 200 as a literal, and at the definition of a limit constant', () => {
      expect(rules('dao.getAll({ limit: 5000 })')).toEqual(['L1'])
      expect(rules('query(c, limit(1000))')).toEqual(['L1'])
      expect(rules('const PICKUPS_LIMIT = 500')).toEqual(['L1'])
      expect(rules('export const EXPORT_ROW_CAP = 20_000')).toEqual(['L1'])
      expect(rules('const ROWS = 500\ndao.getAll({ limit: ROWS })')).toEqual(['L1'])
    })
    it('accepts the standard page sizes and an export page of 200', () => {
      expect(rules('dao.getAll({ limit: 50 })')).toEqual([])
      expect(rules('export const EXPORT_PAGE_SIZE = 200')).toEqual([])
      expect(rules('const PAGE_SIZE = 20\ndao.getAll({ limit: PAGE_SIZE })')).toEqual([])
    })
    it('flags an effect that drains a cursor list to the end', () => {
      expect(rules('useEffect(() => {\n  if (hasNextPage && !isFetchingNextPage) void fetchNextPage()\n}, [hasNextPage])')).toEqual(['L1'])
      expect(rules('useEffect(() => { if (hasMore && !loadingMore) loadMore() }, [hasMore])')).toEqual(['L1'])
    })
    it('accepts an effect that only reads the cursor state, and a user-driven load more', () => {
      expect(rules('useEffect(() => { setDone(!hasNextPage) }, [hasNextPage])')).toEqual([])
      expect(rules('<Footer onLoadMore={() => list.fetchNextPage()} hasMore={hasMore} />')).toEqual([])
    })
    it('leaves REST list calls alone (bounded server-side)', () => {
      expect(rules("const r = await ApiRepository.work.tasks.page({ status: 'todo' }, after)")).toEqual([])
      expect(rules("const r = await apiClient.get('/admin/projects', { params: { cursor } })")).toEqual([])
    })
    it('ignores comments', () => {
      expect(rules("// getDocs(query(collection(db, 'x')))")).toEqual([])
    })
  })

  describe('L2 offset pagination', () => {
    it('flags the shim, offset options, page * size, startAt and paging slices', () => {
      expect(rules('offsetToCursor(offset)')).toEqual(['L2'])
      expect(rules('fetch({ limit: 30, offset: 60 })')).toEqual(['L2'])
      expect(rules('const skip = page * pageSize')).toEqual(['L2'])
      expect(rules('const skip = (page - 1) * 20')).toEqual(['L2'])
      expect(rules('query(c, startAt(40))')).toEqual(['L2'])
      expect(rules('rides.slice(page * 10, 10)')).toContain('L2')
      expect(rules('rows.slice(start, start + pageSize)')).toEqual(['L2'])
    })
    it('accepts a typed offset field and cursors', () => {
      expect(rules('offset: number')).toEqual([])
      expect(rules('query(c, startAfter(snap))')).toEqual([])
      expect(rules('const first = rows.slice(0, 3)')).toEqual([])
    })
  })

  describe('L3 page numbers', () => {
    it('flags page counters, rows-per-page and the pagination component', () => {
      expect(rules('const [currentPage, setCurrentPage] = useState(0)')).toEqual(['L3'])
      expect(rules('setPage(p + 1)')).toEqual(['L3'])
      expect(rules('const totalPages = 4')).toEqual(['L3'])
      expect(rules('const [docsPerPage, setDocsPerPage] = useState(8)')).toEqual(['L3'])
      expect(rules('const rowsPerPage = value === -1 ? 8 : value')).toEqual(['L3'])
      expect(rules('<Pagination total={n} onPage={go} />')).toEqual(['L3'])
    })
    it('accepts the cursor list vocabulary', () => {
      expect(rules('const { pages, fetchNextPage, hasNextPage } = q')).toEqual([])
      expect(rules('<ListFooter count={count} hasMore={hasMore} />')).toEqual([])
    })
  })

  describe('L4 client totals', () => {
    it('flags a list length shown as text', () => {
      expect(rules('<h3>Corridas ({rides.length})</h3>')).toEqual(['L4'])
      expect(rules('<p>{activeRides.length}</p>')).toEqual(['L4'])
    })
    it('flags a reduce summing a loaded list', () => {
      expect(rules('const t = transactions.reduce((s, r) => s + r.amount, 0)')).toEqual(['L4'])
    })
    it('flags a total/count assigned from a list length', () => {
      expect(rules('const totalRides = rides.length')).toEqual(['L4'])
      expect(rules('return { totalEarnings: x, countItems: items.length }')).toEqual(['L4'])
      expect(rules('const total = searching ? rows.length : count')).toEqual(['L4'])
    })
    it('flags a count taken with filter().length over a loaded list', () => {
      expect(rules('const late = tasks.filter(t => t.due < now).length')).toEqual(['L4'])
    })
    it('accepts server totals, props, logs and unrelated lengths', () => {
      expect(rules('<Footer itemCount={rides.length} />')).toEqual([])
      expect(rules('log(`n=${data.length}`)')).toEqual([])
      expect(rules('const totalRequirements = Object.keys(strength).length')).toEqual([])
      expect(rules('const { count } = await rideTotals(uid)')).toEqual([])
      expect(rules('const n = people.filter(Boolean).length')).toEqual([])
    })
    it('does not mistake the tail of a word for a list name', () => {
      expect(rules('<td>{d.permissions.length}</td>')).toEqual([])
      expect(rules('<td>{profile.permissions.length}</td>')).toEqual([])
    })
  })

  describe('L5 unbounded listener', () => {
    it('flags onSnapshot over a query without a limit', () => {
      expect(rules("onSnapshot(query(collection(db, 'x'), where('a', '==', 1)), cb)")).toEqual(['L5'])
    })
    it('flags a DAO listener without a limit and accepts a bounded or pass-through one', () => {
      expect(rules("dao.listenAllByField('status', 'idle', cb, err)")).toEqual(['L5'])
      expect(rules('listenAll(cb, err, { limit: 20 })')).toEqual([])
      expect(rules('rideUseCase.listenAll(onNext, onError, options)')).toEqual([])
    })
    it('accepts a bounded query and a single-document listener', () => {
      expect(rules("onSnapshot(query(collection(db, 'x'), limit(30)), cb)")).toEqual([])
      expect(rules('onSnapshot(doc(db, "rides", id), cb)')).toEqual([])
    })
  })

  describe('it would have caught the pre-phase defects (excerpts of 03a5a91)', () => {
    // pages/main/Drivers/index.tsx: page numbers and offset paging.
    const OLD_DRIVERS_PAGE = `
      import { Pagination } from '@/components/Pagination'
      const [currentPage, setCurrentPage] = useState(0)
      const [docsPerPage, setDocsPerPage] = useState(8)
      const { drivers, pagination } = useDrivers(
        docsPerPage,
        currentPage * docsPerPage,
      )
      const rowsPerPage = value === -1 ? 8 : value
      <Pagination currentPage={currentPage} />
    `
    // domain/usecases/financeUseCase.ts: the ledger read 5000 of everything.
    const OLD_FINANCE_LEDGER = `
      const ridesRes = await ApiRepository.rides.getAll({ limit: 5000 })
      const topupsRes = await ApiRepository.walletTopupRequests.getAll({
        limit: 5000
      })
    `
    // pages/main/home.tsx: totals taken from the loaded lists.
    const OLD_HOME = `
      <p className="text-3xl">
        {users.length}
      </p>
      <p>{drivers.length}</p>
      rideCount: rides.filter(r => r.driver?.id === driver.id && r.status === 'completed').length
    `
    // domain/usecases/BaseUseCase.ts: offset translated to a cursor by re-reading.
    const OLD_BASE_USE_CASE = `
      protected async offsetToCursor<T extends { id: string }>(repository, base, offset: number) {
        const skipped = await repository.getAll({ ...base, limit: offset })
      }
    `
    it('the drivers page: page numbers and offset', () => {
      const found = rules(OLD_DRIVERS_PAGE)
      expect(found).toContain('L2')
      expect(found).toContain('L3')
    })
    it('the finance ledger: two limits of 5000', () => {
      expect(rules(OLD_FINANCE_LEDGER)).toEqual(['L1', 'L1'])
    })
    it('the home page: list lengths as totals', () => {
      expect(rules(OLD_HOME)).toEqual(['L4', 'L4', 'L4', 'L4'])
    })
    it('the base use case: offset to cursor', () => {
      expect(rules(OLD_BASE_USE_CASE)).toContain('L2')
    })
  })
})
