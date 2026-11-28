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
| `routes.json` | every route, its group, and extra states (tabs, modals) |

## One-time setup

```bash
cd web-kandengue_painel-ts
npm install                      # playwright is a devDependency
npx playwright install chromium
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
`--only <route ids>`, `--theme claro|escuro|both`, `--base <url>`, `--headed`.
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
