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
//   --headed  show the browser
//
// Environment: uses the installed Google Chrome by default; PW_CHANNEL=chromium picks
// the Playwright Chromium download (npx playwright install chromium).
//
// Exit code is non-zero when any route fails (404 page, error boundary, no
// access page, timeout). The remaining routes are still captured.

import { chromium } from 'playwright'
import { mkdirSync, readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const here = path.dirname(fileURLToPath(import.meta.url))

// ── Arguments ──────────────────────────────────────────────────────────────
const argv = process.argv.slice(2)
const arg = (name, fallback) => {
  const i = argv.indexOf(`--${name}`)
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : fallback
}
const label = arg('label', 'antes')
const groupArg = arg('group', 'all')
const outDir = arg('out', path.join(here, 'out'))
const only = arg('only', '')?.split(',').filter(Boolean)
const themeArg = arg('theme', 'both')
const base = arg('base', 'http://localhost:5174')
const headed = argv.includes('--headed')

const manifest = JSON.parse(readFileSync(path.join(here, 'routes.json'), 'utf8'))
const idsFile = path.join(here, 'ids.json')
if (!existsSync(idsFile)) {
  console.error('ids.json is missing: run the seed first (stack.sh start).')
  process.exit(2)
}
const ids = JSON.parse(readFileSync(idsFile, 'utf8'))

// The work module's demo seed uses random ids: read one project id from the
// Firestore emulator (the `owner` token bypasses the rules).
async function addWorkIds() {
  try {
    const res = await fetch(
      'http://localhost:8080/v1/projects/kandengue-atrevido-5740d/databases/(default)/documents/workProjects?pageSize=1',
      { headers: { Authorization: 'Bearer owner' } }
    )
    const body = await res.json()
    const name = body.documents?.[0]?.name
    if (name) ids.workProject = name.split('/').pop()
  } catch {
    /* the route using {workProject} will fail loudly */
  }
}
await addWorkIds()

const THEMES = [
  ['claro', 'light'],
  ['escuro', 'dark']
].filter(([pt]) => themeArg === 'both' || themeArg === pt)

const routes = manifest.routes.filter(
  r => (groupArg === 'all' || r.group === groupArg) && (!only?.length || only.includes(r.id))
)
if (!routes.length) {
  console.log(`No routes for group "${groupArg}" (nothing to capture).`)
  process.exit(0)
}

/** `{driver}` in a path becomes the seeded id of that name. */
const resolvePath = p =>
  p.replace(/\{(\w+)\}/g, (_, key) => {
    if (!ids[key]) throw new Error(`ids.json has no "${key}"`)
    return encodeURIComponent(ids[key])
  })

// ── Page helpers ───────────────────────────────────────────────────────────
const LOADING_TEXT = ['A confirmar os seus acessos', 'Carregando', 'A carregar']
const SPINNER = '.animate-spin, [role="progressbar"], [aria-busy="true"], .skeleton, .animate-pulse'

/** Waits until nothing looks like it is loading. Never throws: a screenshot of a slow page beats none. */
async function settle(page, { waitText, extraMs = 600 } = {}) {
  await page.waitForLoadState('load').catch(() => {})
  const deadline = Date.now() + 25000
  if (waitText) await page.getByText(waitText, { exact: false }).first().waitFor({ timeout: 20000 }).catch(() => {})
  let calmSince = 0
  while (Date.now() < deadline) {
    const busy = await page
      .evaluate(
        ([sel, texts]) => {
          const visible = el => {
            const r = el.getBoundingClientRect()
            return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'
          }
          if ([...document.querySelectorAll(sel)].some(visible)) return true
          const body = document.body.innerText || ''
          return texts.some(t => body.includes(t))
        },
        [SPINNER, LOADING_TEXT]
      )
      .catch(() => true)
    if (!busy) {
      calmSince ||= Date.now()
      if (Date.now() - calmSince > 500) break
    } else {
      calmSince = 0
    }
    await page.waitForTimeout(150)
  }
  // Fonts and images (the placeholders are data URIs) and map tiles.
  await page.evaluate(() => document.fonts?.ready).catch(() => {})
  // Chart.js animates for about a second after the data arrives.
  const hasCanvas = await page.evaluate(() => !!document.querySelector('canvas')).catch(() => false)
  await page.waitForTimeout(hasCanvas ? Math.max(extraMs, 1800) : extraMs)
}

/** Looks at what is on screen and says what is wrong, or null. */
async function problemOf(page, route) {
  const text = await page.evaluate(() => document.body.innerText || '')
  if (!route.expect404 && /Algo está faltando\./.test(text)) return 'the 404 page is showing'
  if (/Something went wrong|Ocorreu um erro inesperado|Erro inesperado/i.test(text)) return 'an error boundary is showing'
  if (!route.expectNoAccess && /Sem acesso a esta página/.test(text)) return 'the "no access" page is showing'
  if (!route.public && page.url().includes('/login')) return 'redirected to the login screen'
  if (/Não foi possível confirmar os seus acessos/.test(text)) return 'the access check failed (is the API up?)'
  return null
}

async function runAction(page, action) {
  const timeout = 8000
  const target = () => {
    if (action.selector) return page.locator(action.selector).nth(action.nth ?? 0)
    if (action.role) return page.getByRole(action.role, { name: action.text, exact: action.exact ?? false }).nth(action.nth ?? 0)
    if (action.label) return page.getByLabel(action.label, { exact: action.exact ?? false }).nth(action.nth ?? 0)
    if (action.placeholder) return page.getByPlaceholder(action.placeholder).nth(action.nth ?? 0)
    return page.getByText(action.text, { exact: action.exact ?? false }).nth(action.nth ?? 0)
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

async function newThemedContext(browser, themeKey) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: 'pt-PT',
    timezoneId: 'Africa/Luanda',
    reducedMotion: 'reduce'
  })
  // `useColorMode` reads this key (JSON-encoded) from localStorage.
  await context.addInitScript(theme => {
    try {
      localStorage.setItem('color-theme', JSON.stringify(theme))
    } catch {
      /* private mode */
    }
  }, themeKey)
  return context
}

async function login(page) {
  await page.goto(`${base}/login`, { waitUntil: 'load' })
  await page.locator('#emailId').fill(ids.adminEmail)
  await page.locator('#passId').fill(ids.adminPassword)
  await page.getByRole('button', { name: /Efetuar login/i }).click()
  await page.waitForURL(url => !url.pathname.startsWith('/login'), { timeout: 30000 })
  await settle(page)
}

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
    path.join(outDir, route.group, `${route.id}${state ? `--${state}` : ''}-${label}-${themePt}.png`)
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

  for (const state of route.states ?? []) {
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
      const context = await newThemedContext(browser, themeKey)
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
