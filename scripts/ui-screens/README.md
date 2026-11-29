# Admin panel screenshot harness

Reproducible screenshots of every screen of the panel, in light and dark, over
**synthetic data only**. Used to compare the panel before and after the UI phase.

Nothing here touches production: the Firebase emulators start empty (no
`--import`), the seed refuses to run unless `FIRESTORE_EMULATOR_HOST` and
`FIREBASE_AUTH_EMULATOR_HOST` are set, and every document carries `demo: true`.
Names are invented, phones are `+244 900 000 xxx`, emails end in `.test`.

## Files

| file | what it does |
| --- | --- |
| `stack.sh` | starts the emulators, seeds, starts the API and the panel; `stop` kills only what it started |
| `seed.mjs` | the synthetic data (also writes `ids.json`, the ids `routes.json` uses) |
| `capture.mjs` | Playwright: logs in through the real login screen and captures `routes.json` |
| `smoke.mjs` | Playwright smoke test: runs the `smoke` steps of `routes.json` and fails on console errors, failed requests, bad text, money without Kz, clipped or overlapping elements |
| `lib.mjs` | what `capture.mjs` and `smoke.mjs` share: arguments, ids, `settle`, `login`, themed context |
| `routes.json` | every route, its group, and extra states (tabs, modals) |

## One-time setup

```bash
cd web-kandengue_painel-ts
npm install                      # playwright is a devDependency (the installed Google Chrome is used; no browser download)
```

Needs Java (for the Firestore emulator), `firebase-tools`, and the API repo
checked out next to this one (`../node-fastify-kandengue_atrevido-ts`, with its
dependencies installed and a `.env`; the stack overrides the emulator hosts).

## Run

```bash
scripts/ui-screens/stack.sh start        # emulators :8080 :9099 :9199, API :3000, panel :5174
node scripts/ui-screens/capture.mjs --label antes --group all --out ../docs-kandengue-md/docs/painel-ui-screens
scripts/ui-screens/stack.sh stop
```

Login used by the capture: `demo-admin@kandengue.test` / `demo1234` (Direction
mark, every permission).

`capture.mjs` options: `--label antes|depois`, `--group <id>|all`, `--out <dir>`,
`--only <route ids>`, `--theme claro|escuro|both`, `--base <url>`, `--headed`,
`--mobile` (390x844 pass of every list route, no states: `<id>-mobile-<label>-<claro|escuro>.png`).
The capture uses the installed Google Chrome (`channel: 'chrome'`), so no
browser download is needed. Set `PW_CHANNEL=chromium` to use the Playwright
Chromium instead (`npx playwright install chromium`).

Files: `<out>/<group>/<id>-<label>-<claro|escuro>.png`, and for extra states
`<id>--<state>-<label>-<claro|escuro>.png`.

Groups: `g2-drivers`, `g3-lists`, `g4-details`, `g5-promos-misc`,
`g6-dash-frame`, `g7-pricing-settings` (`g1-base` has no routes).

The exit code is non-zero when a route shows the 404 page, an error boundary
or the "no access" page, or a state action fails; the list is printed at the end
and the other routes are still captured. A failed route also leaves a
`...--FAILED-...png` for inspection.

## Adding a screen or a state

Edit `routes.json`. A route is `{ id, path, group, states?, waitText?, public?, expect404? }`.
`{driver}`, `{passenger}`, ... in a path are replaced from `ids.json`. A state
is `{ id, actions: [...] }`, where an action is one of
`click` (`text` | `role`+`text` | `selector`, optional `nth`, `exact`), `fill`
(plus `value`), `press` (`key`), `hover`, `scroll`, `waitText`, `wait` (`ms`).

## Rule: states never confirm

A state may open a modal, a menu or a confirm dialog, but must never click the
confirming button, and must not click anything that writes straight away (some
buttons, such as approving a withdrawal or toggling a promotion, write without
asking). The capture runs against the demo data; re-running `stack.sh start`
reseeds from empty if a state ever mutated something.

States that open an overlay are captured as the 1440x900 viewport (a `fixed`
overlay does not span a full-page capture); tab and expanded states are full page.

## Logs

`/tmp/ui-stack-emulators.log`, `/tmp/ui-stack-seed.log`, `/tmp/ui-stack-api.log`,
`/tmp/ui-stack-panel.log`; PIDs in `/tmp/ui-stack.pids`.

## Smoke test (`smoke.mjs`)

Required by the root `CLAUDE.md` ("Verificação de um grupo ou fase"): a real-browser pass over
every route of a group. It needs the stack (`stack.sh start`) and uses the same login as the capture.

```bash
node scripts/ui-screens/smoke.mjs --group g3-lists            # one group
node scripts/ui-screens/smoke.mjs --group all --out /tmp/ui-smoke
node scripts/ui-screens/smoke.mjs --only drivers-list --theme dark
SMOKE_VERBOSE=1 node scripts/ui-screens/smoke.mjs --group all # prints each step
```

Report: `<out>/<group>.md` and `.json` (default `/tmp/ui-smoke`), plus a screenshot
(`<out>/<group>/<route>--N.png`) for each step that produced a failure. Exit code 1 when
anything failed; every route runs to the end and all failures are listed. A full `--group all`
run takes roughly 40 minutes.

### What fails a route

| kind | meaning |
| --- | --- |
| `console` | `console.error` or an uncaught page error |
| `request` | failed request, or HTTP >= 400 from the local API / emulators |
| `text` | `undefined`, `NaN`, `[object Object]` or `Invalid Date` on screen or in a field |
| `money` | a money value without `Kz`: cells under a Valor / Saldo / Total / Ganho / Preço / Tarifa / Montante / Empresa / Fundo / Falta / Extracto header, label + value pairs with those labels, or a bare `1 234,00` number. Columns that are counts (corridas, usos, ...) are excluded. A header saying "Kz" does NOT excuse the cells |
| `layout` | text sticking out of an `overflow: hidden` box without ellipsis; interactive elements overlapping (only those actually on top at their centre); page frozen (`body` overflow hidden) with no dialog open |
| `page` | 404 page, error boundary, no-access page, redirect to login |
| `style` | an input / select / textarea / react-select control with a transparent computed background (checkboxes, radios, file inputs and the inner react-select input excluded), light and dark |
| `list` | the list rule (repo `CLAUDE.md`): an editable control inside a list item, a Gravar/Guardar button below the list, or an item that opens nothing |
| `loading` | a spinner or "A carregar…" text still on screen after 8 s (15 s at open) |
| `step` | a declared step did not behave: no list growth, search without results, dialog that does not close with Esc or its button, invalid submit without any error, valid submit without success feedback |

### Both themes

Run the light and dark passes (they can run in parallel with separate `--out` dirs):

```bash
node scripts/ui-screens/smoke.mjs --group all --out /tmp/ui-smoke-final
node scripts/ui-screens/smoke.mjs --group all --theme dark --out /tmp/ui-smoke-final-dark   # report: all-dark.md
```

The dark pass skips `formValid` (no writes). Every modal / drawer / form state is screenshotted to
`<out>/forms/<light|dark>/<route>--<state>.png`.

### Allowlist

In `smoke.mjs`, object `ALLOW`, one `reason` per entry. Keep it minimal: an entry hides a problem.
Today: the console line "Failed to load resource" (the same failure is reported under `request`
with its URL), Firestore listen channels aborted on navigation, and image loads cancelled by a navigation.

### `smoke` steps in `routes.json`

Route flags: `listCheck: true` (the list rule is checked: no editable control in the items, no Gravar/Guardar below, the first item opens a detail), `itemSel` (CSS selector of an item when it is not a `[data-row-open]` row or an "Abrir …" button), `noOpen: true` (items open nothing by design), `formShot` (screenshot the form on open), `list: true` (click "Carregar mais" and check the rows grew or "Não há mais resultados"
shows; at least one row), `search: "<term in the seed>"` (type it, results must appear, clear it),
`rows` (row selector, default `tbody tr`), `minRows`, `expectText`, `smoke: false` (skip).
`smoke: [...]` is a list of steps. Names are strings (case-insensitive substring), `/regex/`, or an
array of alternatives, so a label renamed by the UI phase only needs a second entry:

| step | fields |
| --- | --- |
| `loadMore` / `search` | normally implied by `list` / `search`; `search` also takes `placeholder`, `expect` (`false` skips the "term is visible" check) |
| `tab` | `name`, `in` (css scope, e.g. `main`), `selector`, `expect` |
| `click` | `name` or `selector`, `in`, `expect`, `then: "escape"` |
| `seq` | `steps`: runs the inner steps WITHOUT closing the dialog between them (open a drawer, then act inside it) |
| `select` | `option` (visible label), `selector` (default `select`): native filters |
| `shot` | `name`: screenshot of the current state; `click`/`tab` also take `shot` |
| `rowMenu` | opens the actions menu of the first row and closes it |
| `modal` | `open`, `close` (default Cancelar / Fechar), `pre: "rowMenu"`, `steps: [...]`. Opens, checks Esc closes, reopens, checks the close button closes, then runs the inner steps |
| `formInvalid` | `submit`, optional `fill`, `expectError`: submit; an error message / invalid field / error toast must appear, and nothing may navigate away or close the dialog |
| `formValid` | `fill`, `submit`, optional `expect`: submit; a success toast, the expected text, a navigation or a closed dialog must follow. **Writes to the emulator** |

`fill` keys are a label, a placeholder, `a|b` alternatives, or `css=<selector>`; values are text (with
`{{rand}}` letters and `{{num}}` digits so reruns do not collide), `{select: "text"}` or `{check: true}`.
Native `confirm()` dialogs are accepted only during a `formValid`, dismissed otherwise.

### Valid submits write data

`formValid` steps create documents in the emulator (a department, a task, a promotion ...). Reset
with `stack.sh stop && stack.sh start` (the emulators start empty and are reseeded). Reruns without a
reset still work because the values are randomised. Driver / passenger creation has no `formValid` on
purpose: the panel creates the account with the client SDK and that signs the admin in as the new
user, which ends the harness session.
