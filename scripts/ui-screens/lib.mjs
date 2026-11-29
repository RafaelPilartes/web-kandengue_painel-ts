// scripts/ui-screens/lib.mjs
//
// Helpers shared by capture.mjs and smoke.mjs: argument parsing, the seeded ids,
// the "wait until nothing is loading" logic, the login and the themed context.

import { readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

export const here = path.dirname(fileURLToPath(import.meta.url))

export function makeArgs(argv = process.argv.slice(2)) {
  const arg = (name, fallback) => {
    const i = argv.indexOf(`--${name}`)
    return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : fallback
  }
  return { argv, arg }
}

export const loadManifest = () => JSON.parse(readFileSync(path.join(here, 'routes.json'), 'utf8'))

/** Loads ids.json (written by the seed) plus the work project id read from the emulator. */
export async function loadIds() {
  const idsFile = path.join(here, 'ids.json')
  if (!existsSync(idsFile)) {
    console.error('ids.json is missing: run the seed first (stack.sh start).')
    process.exit(2)
  }
  const ids = JSON.parse(readFileSync(idsFile, 'utf8'))
  // The work module's demo seed uses random ids: read one project id from the
  // Firestore emulator (the `owner` token bypasses the rules).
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
  return ids
}

/** `{driver}` in a path becomes the seeded id of that name. */
export const resolvePath = (ids, p) =>
  p.replace(/\{(\w+)\}/g, (_, key) => {
    if (!ids[key]) throw new Error(`ids.json has no "${key}"`)
    return encodeURIComponent(ids[key])
  })

// ── Page helpers ───────────────────────────────────────────────────────────
export const LOADING_TEXT = ['A confirmar os seus acessos', 'Carregando', 'A carregar']
export const SPINNER = '.animate-spin, [role="progressbar"]:not([aria-valuenow]), [aria-busy="true"], .skeleton, .animate-pulse'

/** Waits until nothing looks like it is loading. Never throws: a screenshot of a slow page beats none. */
export async function settle(page, { waitText, extraMs = 600, maxMs = 25000, report } = {}) {
  await page.waitForLoadState('load').catch(() => {})
  const deadline = Date.now() + maxMs
  let settled = false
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
      if (Date.now() - calmSince > 500) {
        settled = true
        break
      }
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
  if (!settled && report) {
    // what is still loading: the visible loading text or the first spinner class
    const what = await page
      .evaluate(([sel, texts]) => {
        const body = document.body.innerText || ''
        const t = texts.find(x => body.includes(x))
        if (t) return `text "${(body.split('\n').find(l => l.includes(t)) || t).trim().slice(0, 60)}"`
        const e = [...document.querySelectorAll(sel)].find(x => x.getBoundingClientRect().width > 0)
        return e ? `<${e.tagName.toLowerCase()} class="${String(e.className).slice(0, 50)}">` : 'unknown'
      }, [SPINNER, LOADING_TEXT])
      .catch(() => 'unknown')
    report(what)
  }
  return settled
}

/** Looks at what is on screen and says what is wrong, or null. */
export async function problemOf(page, route) {
  const text = await page.evaluate(() => document.body.innerText || '')
  if (!route.expect404 && /Algo está faltando\.|Esta página não existe/.test(text)) return 'the 404 page is showing'
  if (/Something went wrong|Ocorreu um erro inesperado|Erro inesperado/i.test(text)) return 'an error boundary is showing'
  if (!route.expectNoAccess && /Sem acesso a esta página/.test(text)) return 'the "no access" page is showing'
  if (!route.public && page.url().includes('/login')) return 'redirected to the login screen'
  if (/Não foi possível confirmar os seus acessos/.test(text)) return 'the access check failed (is the API up?)'
  return null
}

export async function newThemedContext(browser, themeKey, viewport = { width: 1440, height: 900 }) {
  const context = await browser.newContext({
    viewport,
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

export async function login(page, base, ids) {
  await page.goto(`${base}/login`, { waitUntil: 'load' })
  await page.locator('#emailId').fill(ids.adminEmail)
  await page.locator('#passId').fill(ids.adminPassword)
  await page.getByRole('button', { name: /Entrar|Efetuar login/i }).click()
  await page.waitForURL(url => !url.pathname.startsWith('/login'), { timeout: 30000 })
  await settle(page)
}

