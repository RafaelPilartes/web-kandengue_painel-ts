// scripts/ui-screens/capture.mjs
//
// Screenshot harness for the admin panel. Logs in with the demo admin through
// the real login screen, then captures every route of `routes.json` in light
// and dark, at 1440x900, full page.
//
//   node scripts/ui-screens/capture.mjs --label antes --group all --out <dir>
//
// Options:
//   --label   antes | depois (any word; goes in the file name)
//   --group   a group id from routes.json, or `all`
//   --out     output directory; files go to <out>/<group>/<id>-<label>-<claro|escuro>.png
//   --only    comma-separated route ids (debugging)
//   --theme   claro | escuro | both (default both)
//   --base    panel URL (default http://localhost:5174)
//   --mobile  390x844 pass of every LIST route (list: true or listCheck: true), no states:
//             <out>/<group>/<id>-mobile-<label>-<claro|escuro>.png
//   --headed  show the browser
//
// Environment: uses the installed Google Chrome by default; PW_CHANNEL=chromium picks
// the Playwright Chromium download (npx playwright install chromium).
//
// Exit code is non-zero when any route fails (404 page, error boundary, no
// access page, timeout). The remaining routes are still captured.

import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { here, makeArgs, loadManifest, loadIds, resolvePath as resolveWith, settle, problemOf, newThemedContext, login as loginWith } from './lib.mjs'

// ── Arguments ──────────────────────────────────────────────────────────────
const { argv, arg } = makeArgs()
const label = arg('label', 'antes')
const groupArg = arg('group', 'all')
const outDir = arg('out', path.join(here, 'out'))
const only = arg('only', '')?.split(',').filter(Boolean)
const themeArg = arg('theme', 'both')
const base = arg('base', 'http://localhost:5174')
const headed = argv.includes('--headed')
const mobile = argv.includes('--mobile')
const MOBILE_VIEWPORT = { width: 390, height: 844 }

const manifest = loadManifest()
const ids = await loadIds()
const resolvePath = p => resolveWith(ids, p)
const login = page => loginWith(page, base, ids)

const THEMES = [
  ['claro', 'light'],
  ['escuro', 'dark']
].filter(([pt]) => themeArg === 'both' || themeArg === pt)

const routes = manifest.routes.filter(
  r =>
    (groupArg === 'all' || r.group === groupArg) &&
    (!only?.length || only.includes(r.id)) &&
    (!mobile || ((r.list || r.listCheck) && !r.public))
)
if (!routes.length) {
  console.log(`No routes for group "${groupArg}" (nothing to capture).`)
  process.exit(0)
}

async function runAction(page, action) {
  const timeout = 8000
  const target = () => {
    if (action.selector) return page.locator(action.selector).filter({ visible: true }).nth(action.nth ?? 0)
    if (action.role) return page.getByRole(action.role, { name: action.text, exact: action.exact ?? false }).nth(action.nth ?? 0)
    if (action.label) return page.getByLabel(action.label, { exact: action.exact ?? false }).nth(action.nth ?? 0)
    if (action.placeholder) return page.getByPlaceholder(action.placeholder).nth(action.nth ?? 0)
    return page.getByText(action.text, { exact: action.exact ?? false }).nth(action.nth ?? 0)
  }
  // `text` may be a list of alternative names (old and new label): use the first that is on screen.
  if (Array.isArray(action.text)) {
    for (const alt of action.text) {
      const probe = { ...action, text: alt }
      const loc = probe.role
        ? page.getByRole(probe.role, { name: alt, exact: probe.exact ?? false })
        : page.getByText(alt, { exact: probe.exact ?? false })
      if (await loc.count()) {
        action = probe
        break
      }
    }
    if (Array.isArray(action.text)) action = { ...action, text: action.text[0] }
  }
  switch (action.type) {
    case 'click':
      await target().click({ timeout })
      break
    case 'fill':
      await target().fill(action.value, { timeout })
      break
    case 'press':
      await page.keyboard.press(action.key)
      break
    case 'hover':
      await target().hover({ timeout })
      break
    case 'scroll':
      await target().scrollIntoViewIfNeeded({ timeout })
      break
    case 'waitText':
      await page.getByText(action.text, { exact: false }).first().waitFor({ timeout: action.timeout ?? 10000 })
      break
    case 'wait':
      await page.waitForTimeout(action.ms ?? 500)
      break
    default:
      throw new Error(`unknown action type "${action.type}"`)
  }
  await page.waitForTimeout(action.settle ?? 400)
}

// ── Capture ────────────────────────────────────────────────────────────────
const failures = []
let taken = 0

// Overlays (modals, drawers, confirm dialogs) are `position: fixed`: a full-page
// capture would leave them covering only the first 900px, so states that open
// one are captured as the 1440x900 viewport instead.
async function shoot(page, file, fullPage = true) {
  mkdirSync(path.dirname(file), { recursive: true })
  await page.screenshot({ path: file, fullPage })
  taken++
}

async function captureRoute(page, route, themePt) {
  const file = state =>
    path.join(outDir, route.group, `${route.id}${state ? `--${state}` : ''}${mobile ? '-mobile' : ''}-${label}-${themePt}.png`)
  const url = base + resolvePath(route.path)

  const open = async () => {
    await page.goto(url, { waitUntil: 'load' })
    await settle(page, { waitText: route.waitText })
  }

  try {
    await open()
    const problem = await problemOf(page, route)
    if (problem) {
      failures.push(`${route.id} (${themePt}): ${problem}`)
      await shoot(page, file('FAILED'))
      return
    }
    await shoot(page, file(''))
  } catch (err) {
    failures.push(`${route.id} (${themePt}): ${err.message.split('\n')[0]}`)
    return
  }

  for (const state of mobile ? [] : route.states ?? []) {
    try {
      await open()
      for (const action of state.actions) await runAction(page, action)
      await settle(page, { extraMs: 300 })
      const problem = await problemOf(page, route)
      if (problem) {
        failures.push(`${route.id}/${state.id} (${themePt}): ${problem}`)
        continue
      }
      await shoot(page, file(state.id), state.fullPage ?? /^tab-|expanded|submenu/.test(state.id))
    } catch (err) {
      failures.push(`${route.id}/${state.id} (${themePt}): ${err.message.split('\n')[0]}`)
    }
  }
}

const browser = await chromium.launch({
  headless: !headed,
  channel: process.env.PW_CHANNEL || 'chrome'
})

try {
  for (const [themePt, themeKey] of THEMES) {
    // Public routes (login, 404 without a session) use a context with no session.
    const publicRoutes = routes.filter(r => r.public)
    const privateRoutes = routes.filter(r => !r.public)

    if (publicRoutes.length) {
      const context = await newThemedContext(browser, themeKey)
      const page = await context.newPage()
      for (const route of publicRoutes) {
        console.log(`[${themePt}] ${route.id}`)
        await captureRoute(page, route, themePt)
      }
      await context.close()
    }

    if (privateRoutes.length) {
      const context = await newThemedContext(browser, themeKey, mobile ? MOBILE_VIEWPORT : undefined)
      const page = await context.newPage()
      await login(page)
      for (const route of privateRoutes) {
        console.log(`[${themePt}] ${route.id}`)
        await captureRoute(page, route, themePt)
      }
      await context.close()
    }
  }
} finally {
  await browser.close()
}

console.log(`\n${taken} screenshots in ${outDir}`)
if (failures.length) {
  console.error(`\n${failures.length} FAILED:`)
  for (const f of failures) console.error(`  - ${f}`)
  process.exit(1)
}
