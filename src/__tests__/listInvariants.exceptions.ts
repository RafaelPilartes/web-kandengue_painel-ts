import type { ListException } from './listInvariants'

/*
 * Panel exceptions to the list rules. The list can only SHRINK: the source
 * guard fails when an entry no longer matches anything, or has no reason. A
 * new entry needs a written reason in one line, and a screen that is merely
 * "not done yet" is a task, not an exception.
 * (Not shared with the apps: each repository lists its own.)
 *
 * Seeded from docs-kandengue-md/docs/inventario-listas-fase-dados.md §7.2.
 * Entries from §7.2 that the engine cannot see (so cannot be excepted, as an
 * entry that matches nothing fails) are left out on purpose; they are
 * reported with the guard instead: the driver-detail 50-row reads, the
 * "Projectos em que estou" union (three server counts), the engine limits
 * (`?? 50`, `?? 10`), the fixed-constant lists and the REST admin/pricing
 * lists.
 */
export const LIST_EXCEPTIONS: ListException[] = [
  // ── engine / page-size reports (the size of a page just read, not a total) ──
  {
    rule: 'L4',
    file: 'modules/Api/firebase/BaseFirebaseDAO.ts',
    match: 'count: data.length',
    reason: 'the engine reports the size of the page it just read (pagination.count), not a total'
  },
  {
    rule: 'L4',
    file: 'modules/Api/firebase/promotion.dao.ts',
    match: 'count: data.length',
    reason: 'same as the engine: the size of the sub-collection page just read'
  },
  {
    rule: 'L4',
    file: 'modules/Api/rest/workPages.ts',
    match: 'count: page.items.length',
    reason: 'the size of the REST page just read (pagination.count); the server total comes from the counts endpoints'
  },
  // ── bounded by construction ──
  {
    rule: 'L1',
    file: 'modules/Api/firebase/withdrawal.dao.ts',
    match: "where(documentId(), 'in'",
    reason: 'reads exactly the earning_ids of ONE withdrawal request, in batches of 30: the bound is the request (A20)'
  },
  {
    rule: 'L4',
    file: 'pages/main/Referral/WithdrawalDetails.tsx',
    match: 'earnings.length',
    reason: 'the earnings linked to one withdrawal are all loaded by id (A20); the heading counts that request, not a list'
  },
  {
    rule: 'L4',
    file: 'components/ExportListButton.tsx',
    match: 'searchRows.length',
    reason: 'a search result is a bounded in-memory set (search limit 10); its length is the number of rows that will be exported'
  },
  {
    rule: 'L4',
    file: 'pages/main/Work/Tasks/TaskChecklist.tsx',
    match: '{group.items.length}',
    reason: 'the items of ONE task checklist group (a field of the task, a few lines), not a list read from the database'
  },
  {
    rule: 'L4',
    file: 'pages/main/Work/Tasks/TaskChecklist.tsx',
    match: 'items.filter(i => i.done).length',
    reason: 'the done count of ONE task checklist (a field of the task, a few lines), not a list read from the database'
  },
  // ── capped reads, said out loud ──
  {
    rule: 'L1',
    file: 'utils/rangeExport.ts',
    match: 'EXPORT_ROW_CAP',
    reason: 'whole-range export: pages of 200 up to a 20 000 cap, and `truncated` is told to the admin (Finance and list exports)'
  },
  {
    rule: 'L1',
    file: 'modules/Api/firebase/metricsDaily.dao.ts',
    match: 'METRICS_RANGE_LIMIT',
    reason: 'metrics_daily has one document per day: 400 is a year and room to spare'
  },
  {
    rule: 'L1',
    file: 'viewModels/RideViewModel.ts',
    match: 'PICKUPS_LIMIT',
    reason: 'Metrics pickup map: one-shot read of 500 pickups, no "load more" by design (a heat map, not a list)'
  },
  {
    rule: 'L1',
    file: 'viewModels/LowBalanceViewModel.ts',
    match: 'LOW_BALANCE_SCAN_LIMIT',
    reason: '500 wallets filtered in memory on purpose: where(balance < min) would hide the wallets that have no `balance` field'
  },
  {
    rule: 'L1',
    file: 'modules/Api/firebase/driver.dao.ts',
    match: 'ONLINE_DRIVERS_CAP',
    reason: 'fleet map listener capped at 300 online drivers; the screen says "A mostrar N de M" from the server count'
  },
  {
    rule: 'L4',
    file: 'pages/main/Rides/realtime.tsx',
    match: 'onlineDrivers.length',
    reason: 'the caption "A mostrar N de M" prints the length of the capped fleet feed next to the server count M'
  },
  {
    rule: 'L4',
    file: 'pages/main/home.tsx',
    match: 'activeRides.length',
    reason: 'the caption "A mostrar N de M" prints the length of the bounded active-rides feed next to the server count M'
  },
  // ── pickers that read a small set to the end ──
  {
    rule: 'L1',
    file: 'viewModels/WorkViewModel.ts',
    match: 'useEffect(() => { if (hasNextPage &&',
    reason: 'project picker: a select needs every project (a few dozen, pages of 100) and there is no GET /projects/:id yet'
  },
  {
    rule: 'L1',
    file: 'pages/main/Work/Calendar/index.tsx',
    match: 'useEffect',
    reason: 'a grid cell needs every deadline of its day: one month of due dates is read to the end, so "+N mais" stays exact'
  },
  // ── pending decisions and deploy-order fallbacks ──
  {
    rule: 'L4',
    file: 'pages/main/Rides/FareReview/index.tsx',
    match: 'rides.filter',
    reason: "fare review tab counts filter the loaded pages: pending Rafael's P3 decision"
  },
  {
    rule: 'L4',
    file: 'pages/main/Work/fallback.ts',
    match: 'total: tasks.length',
    reason: 'TEMPORARY deploy-order fallback while the API count endpoints answer 404: remove after the API with N15 is live'
  },
  {
    rule: 'L4',
    file: 'pages/main/Work/fallback.ts',
    match: 'tasks.filter(t => late(t, now)).length',
    reason: 'TEMPORARY deploy-order fallback while the API count endpoints answer 404: remove after the API with N15 is live'
  }
]
