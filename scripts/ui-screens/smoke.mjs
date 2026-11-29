// scripts/ui-screens/smoke.mjs
//
// Real-browser SMOKE TEST of the admin panel, driven by the `smoke` steps in
// routes.json. Same login / theme / "wait until nothing is loading" code as
// capture.mjs (see lib.mjs). Run it against the local stack (stack.sh start):
//
//   node scripts/ui-screens/smoke.mjs --group <group id | all> [--base http://localhost:5174] [--out <dir>]
//
// Options:
//   --group   a group id from routes.json, or `all`
//   --only    comma-separated route ids (debugging)
//   --out     report directory (default /tmp/ui-smoke); writes <group>.md, <group>.json and screenshots
//   --theme   light | dark (default light). Dark skips the steps that WRITE (formValid) and writes <group>-dark.md
//   --base    panel URL (default http://localhost:5174)
//   --headed  show the browser
//
// Per route: open, wait for the content, run the declared steps, and collect
// every failure instead of stopping at the first one. Failure kinds:
//   console   console.error / uncaught page error
//   request   request failed or HTTP >= 400 to the local API / emulators
//   text      `undefined`, `NaN`, `[object Object]`, `Invalid Date` on screen
//   money     a money value shown without "Kz"
//   layout    clipped text, or interactive elements overlapping each other
//   page      404 page, error boundary, no-access page, redirected to login
//   step      a declared step did not behave (no growth, no modal, no error shown...)
//   loading   a spinner / "A carregar…" text that is still there after 8 s
//   style     a form control (input / select / textarea / react-select) with a transparent background
//   list      a list that breaks the list rule: editable control inside an item, a Gravar/Guardar button
//             below the list, or an item that does not open a detail
//
// Exit code is non-zero when any route has a failure. Valid-submit steps WRITE to
// the emulator: restart the stack (stack.sh stop && start) to get clean data.

import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import {
  makeArgs, loadManifest, loadIds, resolvePath, settle, problemOf, newThemedContext, login
} from './lib.mjs'

const { argv, arg } = makeArgs()
const groupArg = arg('group', 'all')
const only = arg('only', '')?.split(',').filter(Boolean)
const outDir = arg('out', '/tmp/ui-smoke')
const themeKey = arg('theme', 'light')
const base = arg('base', 'http://localhost:5174')
const headed = argv.includes('--headed')

const manifest = loadManifest()
const ids = await loadIds()

const routes = manifest.routes.filter(
  r => (groupArg === 'all' || r.group === groupArg) && (!only?.length || only.includes(r.id)) && r.smoke !== false
)
if (!routes.length) {
  console.log(`No routes for group "${groupArg}".`)
  process.exit(0)
}

// ── Allowlist ───────────────────────────────────────────────────────────────
// Every entry needs a reason. Keep this list minimal: an entry hides a real
// problem from the next person, so it must be an artefact of the local stack
// and not of the panel.
const ALLOW = {
  console: [
    {
      // The browser logs every failed HTTP response as a console error; the same
      // failure is already reported once, with its URL, under `request`.
      match: /^Failed to load resource/,
      reason: 'duplicate of the `request` failure (the browser console only prints the status)'
    }
  ],
  request: [
    {
      // Firestore keeps long-lived listen channels open; navigating or closing a
      // listener aborts them. Not an error of the panel.
      match: u => /ERR_ABORTED/.test(u.failure ?? '') && /google\.firestore|firestore\.googleapis|:8080\//.test(u.url),
      reason: 'Firestore listen channel aborted when a listener or the page is closed'
    },
    {
      match: u => /[?&]t=\d+/.test(u.url) && /\/src\//.test(u.url),
      reason: 'Vite hot-update request interrupted while a source file is being edited (dev server only)'
    },
    {
      // Navigating away cancels in-flight image / tile loads.
      match: u => /ERR_ABORTED/.test(u.failure ?? '') && /\.(png|jpe?g|webp|svg|gif)(\?|$)/.test(u.url),
      reason: 'image load cancelled by a navigation'
    }
  ],
  text: [
    // (none yet)
  ]
}

// ── Failure collection ──────────────────────────────────────────────────────
let current = null // the route record being exercised
let shotCount = 0
const report = []

const add = (kind, message, evidence = '') => {
  if (!current) return
  // A step that provokes an error on purpose (wrong password) declares `expectErrors`.
  if (current.muted && (kind === 'console' || kind === 'request')) return
  const key = `${kind}|${message}|${evidence}`
  if (current._seen.has(key)) return
  current._seen.add(key)
  current.failures.push({ kind, message, evidence, step: current.step, shot: null })
}

const isLocal = url => /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(url)

// Native confirm()/alert(): accepted only while a valid submit is running (the panel asks
// "Não poderá alterar o email, pretende continuar?" before creating accounts), dismissed otherwise.
let acceptNativeDialogs = false

function attachListeners(page) {
  page.on('dialog', d => (acceptNativeDialogs ? d.accept() : d.dismiss()).catch(() => {}))
  page.on('console', msg => {
    if (msg.type() !== 'error') return
    const text = msg.text()
    if (ALLOW.console.some(a => a.match.test(text))) return
    const loc = msg.location()
    add('console', text.slice(0, 300), loc?.url ? `${loc.url}:${loc.lineNumber}` : '')
  })
  page.on('pageerror', err => add('console', `uncaught: ${String(err.message).slice(0, 300)}`))
  page.on('requestfailed', req => {
    const u = { url: req.url(), failure: req.failure()?.errorText }
    if (!isLocal(u.url) && !/firestore|identitytoolkit|securetoken/.test(u.url)) return
    if (ALLOW.request.some(a => a.match(u))) return
    add('request', `${req.method()} ${u.url.slice(0, 160)} -> ${u.failure}`)
  })
  page.on('response', res => {
    const url = res.url()
    if (res.status() < 400 || !isLocal(url)) return
    const u = { url, status: res.status() }
    if (ALLOW.request.some(a => a.match(u))) return
    add('request', `${res.request().method()} ${url.slice(0, 160)} -> HTTP ${res.status()}`)
  })
}

// ── DOM checks (run in the page) ────────────────────────────────────────────
const BAD_TEXT = /\bundefined\b|\bNaN\b|\[object Object\]|Invalid Date/

/* eslint-disable */
function inPageChecks({ badTextSource, moneyHeader, moneyExclude, moneyLabel }) {
  const out = { text: [], money: [], clipped: [], overlap: [] }
  const visible = el => {
    const r = el.getBoundingClientRect()
    if (r.width <= 0 || r.height <= 0) return false
    const cs = getComputedStyle(el)
    return cs.visibility !== 'hidden' && cs.display !== 'none' && cs.opacity !== '0'
  }
  const clean = s => (s || '').replace(/\s+/g, ' ').trim()

  // 3. forbidden strings, in text and in field values
  const bad = new RegExp(badTextSource)
  const body = document.body.innerText || ''
  const m = bad.exec(body)
  if (m) {
    const i = m.index
    out.text.push(clean(body.slice(Math.max(0, i - 40), i + 40)))
  }
  for (const f of document.querySelectorAll('input,textarea')) {
    if (bad.test(f.value || '')) out.text.push(`field value "${f.value}"`)
  }

  // 4. money without Kz
  const head = new RegExp(moneyHeader, 'i')
  const exclude = new RegExp(moneyExclude, 'i')
  const empty = /^(—|–|-|n\/a|n\.d\.|não disponível|sem dados|nenhum)$/i
  const hasKz = t => /\bKz\b|AOA/i.test(t)
  const isNumeric = t => /\d/.test(t) && !/[\/:]\d|\d[\/:]/.test(t) // not a date or a time
  for (const table of document.querySelectorAll('table')) {
    const ths = [...table.querySelectorAll('thead th')]
    const cols = ths.map(th => {
      const t = clean(th.innerText)
      return head.test(t) && !exclude.test(t) ? t : null
    })
    if (!cols.some(Boolean)) continue
    for (const tr of table.querySelectorAll('tbody tr')) {
      ;[...tr.children].forEach((td, i) => {
        if (!cols[i] || !visible(td)) return
        const t = clean(td.innerText)
        if (!t || empty.test(t) || hasKz(t) || /%/.test(t) || !isNumeric(t)) return
        out.money.push(`${cols[i]}: "${t.slice(0, 50)}"`)
      })
    }
  }
  // number alone with the old two-decimal form, anywhere
  const pure = /^[-+]?\d{1,3}([.\s  ]\d{3})*,\d{2}$/
  const unit = /\b(km|min|kg|h|s)\b|%/i
  for (const el of document.querySelectorAll('body *')) {
    if (el.children.length || !visible(el)) continue
    const t = clean(el.textContent)
    if (!pure.test(t)) continue
    const around = clean((el.parentElement?.textContent || '') + ' ' + (el.parentElement?.parentElement?.textContent || ''))
    if (hasKz(around) || unit.test(around)) continue
    out.money.push(`bare number "${t}"`)
  }
  // "Label: value" and label / value siblings (stat cards, key-value rows)
  const lab = new RegExp(moneyLabel, 'i')
  for (const el of document.querySelectorAll('dt,label,span,p,div,th')) {
    if (el.closest('table') || el.children.length || !visible(el)) continue
    const t = clean(el.textContent)
    if (t.length > 40 || !lab.test(t) || exclude.test(t)) continue
    let valueEl = el.nextElementSibling
    if (!valueEl && el.parentElement && el.parentElement.children.length === 2) valueEl = el.parentElement.nextElementSibling
    if (!valueEl || !visible(valueEl)) continue
    const v = clean(valueEl.innerText)
    if (v && v.length < 40 && isNumeric(v) && /^[-+]?[\d.\s  ,]+$/.test(v) && !hasKz(v))
      out.money.push(`${t} -> "${v}"`)
  }

  // 5a. clipped text: a text node sticks out of an `overflow: hidden` box that has no ellipsis
  const scrollable = cs => /(auto|scroll)/.test(cs.overflowX)
  for (const el of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(el)
    if (cs.overflowX !== 'hidden' && cs.overflowX !== 'clip') continue
    if (cs.textOverflow === 'ellipsis' || !visible(el)) continue
    if (el.clientWidth <= 2 || el.clientHeight <= 2 || (cs.clip && cs.clip !== 'auto') || /inset\(/.test(cs.clipPath)) continue // sr-only
    if (el.scrollWidth <= el.clientWidth + 1) continue
    if (/^(CANVAS|SVG|IMG|VIDEO)$/i.test(el.tagName) || el.closest('.leaflet-container,svg,canvas')) continue
    const box = el.getBoundingClientRect()
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    let hit = null
    for (let n = walker.nextNode(); n && !hit; n = walker.nextNode()) {
      if (!clean(n.textContent)) continue
      let p = n.parentElement
      let skip = false
      while (p && p !== el) {
        const pcs = getComputedStyle(p)
        if (scrollable(pcs) || pcs.textOverflow === 'ellipsis' || pcs.display === 'none') { skip = true; break }
        p = p.parentElement
      }
      if (skip) continue
      const range = document.createRange()
      range.selectNodeContents(n)
      const r = range.getBoundingClientRect()
      if (r.width > 0 && (r.right > box.right + 1.5 || r.left < box.left - 1.5)) hit = clean(n.textContent)
    }
    if (hit) out.clipped.push(`<${el.tagName.toLowerCase()}> clips "${hit.slice(0, 60)}"`)
  }

  // 5b. interactive elements overlapping each other (only those actually on top at their centre)
  const sel = 'button,a[href],input:not([type=hidden]),select,textarea,[role=button],[role=tab],[role=menuitem]'
  const items = []
  for (const el of document.querySelectorAll(sel)) {
    if (!visible(el) || el.closest('[aria-hidden="true"]')) continue
    const cs = getComputedStyle(el)
    if (cs.pointerEvents === 'none') continue
    const r = el.getBoundingClientRect()
    if (r.width < 6 || r.height < 6 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue
    const cx = Math.min(Math.max(r.left + r.width / 2, 0), innerWidth - 1)
    const cy = Math.min(Math.max(r.top + r.height / 2, 0), innerHeight - 1)
    const top = document.elementFromPoint(cx, cy)
    if (!top || !(top === el || el.contains(top) || top.contains(el))) continue
    items.push({ el, r })
  }
  const name = el => clean(el.innerText || el.value || el.getAttribute('aria-label') || el.placeholder || el.tagName).slice(0, 30)
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i], b = items[j]
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left)
      const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top)
      if (w > 3 && h > 3 && w * h > 24) out.overlap.push(`"${name(a.el)}" overlaps "${name(b.el)}" (${Math.round(w)}x${Math.round(h)}px)`)
    }
  }

  // 6. form controls must have a solid background (light AND dark): a transparent control shows the page through it
  const CONTROLS = [
    'input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=hidden]):not([type=range]):not([type=color]):not([type=submit]):not([type=button]):not([type=image]):not([type=reset])',
    'select',
    'textarea',
    '[class*="react-select__control"]'
  ].join(',')
  out.transparent = []
  for (const el of document.querySelectorAll(CONTROLS)) {
    if (!visible(el)) continue
    const isControl = /react-select__control/.test(el.className?.toString?.() ?? '')
    // the inner input of a react-select is transparent by design: its control is what is checked
    if (!isControl && el.closest('[class*="react-select__"]')) continue
    const cs = getComputedStyle(el)
    if (el.clientWidth <= 2 || el.clientHeight <= 2 || (cs.clip && cs.clip !== 'auto') || /inset\(/.test(cs.clipPath)) continue // sr-only
    const bg = cs.backgroundColor
    if (bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') continue
    // an input embedded in a solid, bordered field box (at most 2 levels up) looks filled: fine
    if (!isControl) {
      let box = el.parentElement
      let embedded = false
      for (let d = 0; d < 2 && box && !embedded; d++, box = box.parentElement) {
        const bcs = getComputedStyle(box)
        const solid = bcs.backgroundColor !== 'rgba(0, 0, 0, 0)' && bcs.backgroundColor !== 'transparent'
        if (solid && parseFloat(bcs.borderTopWidth) > 0) embedded = true
      }
      if (embedded) continue
    }
    const label = el.getAttribute('aria-label') || el.placeholder || el.name || el.id || ''
    out.transparent.push(`<${el.tagName.toLowerCase()}${el.type ? ` type=${el.type}` : ''}> ${isControl ? '(react-select) ' : ''}"${clean(label).slice(0, 40)}" ${String(el.className).replace(/\s+/g, ' ').slice(0, 70)}`)
  }

  // the page must not stay frozen when no dialog is open (react-modal scroll lock leak)
  const dialogs = document.querySelectorAll('[role=dialog]').length
  out.frozen = dialogs === 0 && getComputedStyle(document.body).overflow === 'hidden'
  const root = document.getElementById('root')
  out.rootHidden = dialogs === 0 && root?.getAttribute('aria-hidden') === 'true'
  return out
}
/* eslint-enable */

const CHECK_ARGS = {
  badTextSource: BAD_TEXT.source,
  // columns / labels that hold money
  moneyHeader: '\\b(valor|saldo|total|ganhos?|ganho|pre[cç]o|tarifa|montante|empresa|fundo|falta|extra[ct]o)\\b',
  // ...unless they are counts
  moneyExclude: 'corridas|usos|motoristas|utilizadores|n[ºo°]|quantidade|carregamentos|distância|tempo|%|estado|status',
  moneyLabel: '^(valor|saldo|total|ganhos?|pre[cç]o|tarifa|montante)\\b'
}

async function domChecks(page) {
  let r
  try {
    r = await page.evaluate(inPageChecks, CHECK_ARGS)
  } catch (err) {
    add('step', `checks could not run: ${err.message.split('\n')[0]}`)
    return
  }
  for (const t of r.text) if (!ALLOW.text.some(a => a.match.test(t))) add('text', t)
  for (const t of r.money) add('money', t)
  for (const t of r.transparent) add('style', `transparent background (${themeKey}): ${t}`)
  for (const t of r.clipped) add('layout', `clipped: ${t}`)
  for (const t of r.overlap) add('layout', `overlap: ${t}`)
  if (r.rootHidden) {
    add('layout', 'the app root keeps aria-hidden="true" after the dialog closed (screen readers see an empty page)')
    // Clear it so the next steps can still find elements by role.
    await page.evaluate(() => document.getElementById('root')?.removeAttribute('aria-hidden')).catch(() => {})
  }
  if (r.frozen) add('layout', 'page stays frozen (body overflow hidden) with no dialog open')
  const problem = await problemOf(page, current.route).catch(() => null)
  if (problem) add('page', problem)
}

// ── Step engine ─────────────────────────────────────────────────────────────
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** A name is a string (substring, case-insensitive) or `/regex/`. */
const nameRe = n => {
  const m = /^\/(.+)\/([a-z]*)$/.exec(n)
  return m ? new RegExp(m[1], m[2] || 'i') : new RegExp(esc(n), 'i')
}
const alts = v => (Array.isArray(v) ? v : [v])
const fillVars = s =>
  typeof s === 'string'
    ? s
        .replace(/\{\{rand\}\}/g, () => Math.random().toString(36).slice(2, 7).toUpperCase())
        .replace(/\{\{num\}\}/g, () => String(Math.floor(10000 + Math.random() * 89999)))
    : s

const dialogLoc = page => page.locator('[role=dialog]').last()
const dialogOpen = async page => (await page.locator('[role=dialog]').count()) > 0
const scopeOf = async page => ((await dialogOpen(page)) ? dialogLoc(page) : page.locator('body'))

/** First visible match among the alternative names, trying the given strategies. */
async function find(scope, names, kinds, { last = false, wait = 6000 } = {}) {
  const deadline = Date.now() + wait
  for (;;) {
    const hit = await findOnce(scope, names, kinds, last)
    if (hit) return hit
    if (Date.now() > deadline) break
    await new Promise(r => setTimeout(r, 300))
  }
  throw new Error(`nothing found for ${JSON.stringify(names)} (${kinds.join('/')})`)
}

async function findOnce(scope, names, kinds, last) {
  for (const n of alts(names)) {
    const re = nameRe(n)
    for (const kind of kinds) {
      const loc =
        kind === 'button' ? scope.getByRole('button', { name: re })
        : kind === 'link' ? scope.getByRole('link', { name: re })
        : kind === 'tab' ? scope.getByRole('tab', { name: re })
        : kind === 'label' ? scope.getByLabel(re)
        : kind === 'placeholder' ? scope.getByPlaceholder(re)
        : kind === 'labelText' ? scope.locator('label', { hasText: re }).locator('xpath=..').locator('input,textarea,select').first()
        : scope.getByText(re)
      const count = await loc.count()
      for (let k = 0; k < count; k++) {
        const item = loc.nth(last ? count - 1 - k : k)
        if (await item.isVisible().catch(() => false)) return item
      }
    }
  }
  return null
}

/** Rows of a list. `text:resultados` reads the "N resultados" counter of lists that are not tables. */
const rowCount = async (page, sel) => {
  if (sel !== 'text:resultados') return page.locator(sel).count()
  const m = /(\d+)\s+resultados?/.exec(await page.locator('body').innerText())
  return m ? Number(m[1]) : 0
}
const END_TEXT = /Não há mais resultados/

/** Settles with a 8 s budget: a loading state that never resolves is a `loading` failure, not a hang. */
async function pageSettle(page, ms = 300) {
  await settle(page, { extraMs: ms, maxMs: 8000, report: what => add('loading', `still loading after 8 s: ${what}`) })
}

/** Evidence that the page is showing a validation error. */
const errorEvidence = page =>
  page.evaluate(() => {
    const vis = el => {
      const r = el.getBoundingClientRect()
      return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'
    }
    const scope = document.querySelector('[role=dialog]') || document
    const list = new Set()
    for (const e of scope.querySelectorAll('[role=alert],[aria-invalid=true],.Toastify__toast--error')) if (vis(e)) list.add(e)
    for (const e of document.querySelectorAll('.Toastify__toast--error')) if (vis(e)) list.add(e)
    for (const e of scope.querySelectorAll('[class*="text-red"],[class*="text-danger"],[class*="text-error"],[class*="error"],[class*="invalid"]'))
      if (vis(e) && (e.innerText || '').trim().length > 2 && e.children.length === 0) list.add(e)
    for (const f of scope.querySelectorAll('form')) if (!f.noValidate && !f.checkValidity()) list.add(f)
    return { count: list.size, texts: [...list].map(e => (e.innerText || '').trim()).filter(Boolean).slice(0, 4) }
  })

const toastState = page =>
  page.evaluate(() => {
    const t = sel => [...document.querySelectorAll(sel)].map(e => (e.innerText || '').trim()).filter(Boolean)
    return { ok: t('.Toastify__toast--success'), err: t('.Toastify__toast--error') }
  })

async function fillFields(scope, page, fields) {
  for (const [label, raw] of Object.entries(fields ?? {})) {
    const labels = label.includes('|') ? label.split('|') : [label]
    const target = label.startsWith('css=')
      ? scope.locator(label.slice(4)).first()
      : await find(scope, labels, ['label', 'placeholder', 'labelText'])
    const v = typeof raw === 'object' && raw ? raw : fillVars(raw)
    if (typeof v === 'string') {
      await target.fill(v, { timeout: 5000 })
    } else if (v.select) {
      // react-select: open, type, pick the first match
      const tag = await target.evaluate(e => e.tagName.toLowerCase()).catch(() => '')
      if (tag === 'select') await target.selectOption({ label: v.select })
      else {
        await target.click({ timeout: 5000 })
        await page.keyboard.type(v.select)
        await page.waitForTimeout(500)
        await page.keyboard.press('Enter')
      }
    } else if (v.check !== undefined) {
      await target.setChecked(!!v.check)
    } else if (v.click) {
      await target.click()
    }
    await page.waitForTimeout(80)
  }
}

async function closeAnyDialog(page) {
  for (let i = 0; i < 3 && (await dialogOpen(page)); i++) {
    await page.keyboard.press('Escape')
    await page.waitForTimeout(350)
  }
}

/** What counts as one item of a list: a table row that opens its detail, or a card button "Abrir ...". */
const ITEM_SEL = '[data-row-open], button[aria-label^="Abrir"], [role=button][aria-label^="Abrir"], a[aria-label^="Abrir"]'
const EDITABLE_SEL =
  'input:not([type=hidden]), select, textarea, [contenteditable=""], [contenteditable="true"], [class*="react-select__control"], [class*="react-select__input"]'

let formShots = 0
/** Screenshot of a form / modal / drawer state, kept per theme: <out>/forms/<theme>/<route>--<name>.png */
async function formShot(page, name) {
  const slug = String(name).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60)
  const file = path.join(outDir, 'forms', themeKey === 'dark' ? 'dark' : 'light', `${current.route.id}--${slug}.png`)
  mkdirSync(path.dirname(file), { recursive: true })
  await page.screenshot({ path: file, fullPage: false })
  formShots++
  current.formShots.push(path.relative(outDir, file))
}

const steps = {
  /** Rafael's list rule: no editable control in an item, no Gravar/Guardar below the list, an item opens a detail. */
  async listRules(page, s, route) {
    const found = await page.evaluate(
      ([itemSel, editSel]) => {
        const vis = el => {
          const r = el.getBoundingClientRect()
          return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'
        }
        const clean = t => (t || '').replace(/\s+/g, ' ').trim()
        const items = [...document.querySelectorAll(itemSel)].filter(vis)
        const scopes = new Set(items)
        if (!items.length) for (const tr of document.querySelectorAll('main tbody tr')) if (vis(tr)) scopes.add(tr)
        const editable = []
        for (const scope of scopes)
          for (const e of scope.querySelectorAll(editSel))
            if (vis(e) || /react-select__control/.test(e.className)) editable.push(`${e.tagName.toLowerCase()}${e.type ? `[${e.type}]` : ''} "${clean(e.getAttribute('aria-label') || e.placeholder || e.name || '').slice(0, 30)}" in "${clean(scope.getAttribute('aria-label') || scope.innerText).slice(0, 40)}"`)
        const bottom = items.length ? Math.max(...items.map(i => i.getBoundingClientRect().bottom + scrollY)) : null
        const first = items.length ? items[0].getBoundingClientRect().bottom + scrollY : null
        const save = []
        if (first !== null)
          for (const b of document.querySelectorAll('button')) {
            if (!vis(b) || b.closest('[role=dialog]')) continue
            if (!/^(gravar|guardar)\b/i.test(clean(b.innerText))) continue
            if (b.getBoundingClientRect().top + scrollY > first) save.push(clean(b.innerText))
          }
        return { count: items.length, editable, save, bottom }
      },
      [route.itemSel ?? ITEM_SEL, EDITABLE_SEL]
    )
    for (const e of found.editable.slice(0, 5)) add('list', `editable control inside a list item: ${e}`)
    if (found.editable.length > 5) add('list', `... and ${found.editable.length - 5} more editable controls inside list items`)
    for (const b of [...new Set(found.save)]) add('list', `"${b}" button below the list (nothing is edited in a list)`)
    if (!found.count) {
      if (!route.noOpen) add('list', `no openable item found (${route.itemSel ?? ITEM_SEL}); declare "noOpen": true on the route if it is not a list of openables`)
      return
    }
    if (route.noOpen) return
    // clicking the first item must open a detail: a route change or a dialog
    const urlBefore = page.url()
    const item = page.locator(route.itemSel ?? ITEM_SEL).filter({ visible: true }).first()
    await item.scrollIntoViewIfNeeded({ timeout: 5000 })
    await item.click({ timeout: 5000 })
    const deadline = Date.now() + 6000
    let opened = null
    while (Date.now() < deadline && !opened) {
      await page.waitForTimeout(250)
      if (await dialogOpen(page)) opened = 'dialog'
      else if (page.url() !== urlBefore) opened = 'url'
    }
    if (!opened) throw new Error('clicking the first item opened nothing (no route change, no dialog)')
    await pageSettle(page, 300)
    await domChecks(page) // the detail is a screen too
    if (opened === 'dialog') {
      await formShot(page, 'detail-drawer')
      await closeAnyDialog(page)
      if (await dialogOpen(page)) throw new Error('the item detail did not close with Esc')
    } else {
      await page.goBack({ waitUntil: 'load' }).catch(() => {})
      await settle(page, { waitText: route.waitText, extraMs: 300 })
    }
  },

  /** Runs the inner steps in order WITHOUT closing the dialog between them (open a drawer, then act inside it). */
  async seq(page, s, route, run) {
    for (const inner of s.steps) await run(inner)
  },

  /** A named screenshot of the current state (a form, a drawer). */
  async shot(page, s) {
    await formShot(page, s.name)
  },

  async loadMore(page, s, route) {
    const sel = s.rows ?? route.rows ?? 'tbody tr'
    const before = await rowCount(page, sel)
    const btn = page.getByRole('button', { name: /Carregar mais/i })
    if (!(await btn.count())) {
      const end = END_TEXT.test(await page.locator('body').innerText())
      if (!end) throw new Error('no "Carregar mais" button and no "Não há mais resultados" text')
      return // the whole list fit in one page
    }
    await btn.first().scrollIntoViewIfNeeded()
    await btn.first().click({ timeout: 5000 })
    const deadline = Date.now() + 15000
    for (;;) {
      await page.waitForTimeout(300)
      const after = await rowCount(page, sel)
      const end = END_TEXT.test(await page.locator('body').innerText())
      if (after > before || end) return
      if (Date.now() > deadline) throw new Error(`"Carregar mais" clicked: rows stayed at ${before} and no end text appeared`)
    }
  },

  async search(page, s, route) {
    const sel = s.rows ?? route.rows ?? 'tbody tr'
    const value = s.value ?? route.search
    const expectOpt = s.expect ?? (route.searchExpect === false ? false : undefined)
    const input = s.placeholder
      ? await find(page, s.placeholder, ['placeholder', 'label'])
      : page.getByPlaceholder(/pesquis|procur|buscar|filtr/i).last()
    await input.fill(value, { timeout: 5000 })
    await page.keyboard.press('Enter').catch(() => {})
    const deadline = Date.now() + 12000
    let n = 0
    for (;;) {
      await pageSettle(page, 200)
      n = await rowCount(page, sel)
      const shown = expectOpt === false || (await page.locator('body').innerText()).toLowerCase().includes(String(expectOpt ?? value).toLowerCase())
      if (n > 0 && shown) break
      if (Date.now() > deadline) throw new Error(`search "${value}" gave ${n} row(s) / text ${shown ? 'present' : 'absent'}`)
    }
    await input.fill('')
    await page.keyboard.press('Enter').catch(() => {})
    await pageSettle(page, 200)
  },

  async tab(page, s) {
    const t = s.selector
      ? page.locator(s.selector).nth(s.nth ?? 0)
      : await find(s.in ? page.locator(s.in) : page, s.name, ['tab', 'button', 'link', 'text'], { last: s.last })
    await t.click({ timeout: 5000 })
    await pageSettle(page, 400)
    if (s.expect) await page.getByText(nameRe(s.expect)).first().waitFor({ timeout: 8000 })
    if (s.shot) await formShot(page, s.shot)
  },

  async click(page, s) {
    const scope = s.in ? page.locator(s.in) : await scopeOf(page)
    const t = s.selector ? page.locator(s.selector).filter({ visible: true }).nth(s.nth ?? 0) : await find(scope, s.name, ['button', 'link', 'tab', 'text'])
    await t.click({ timeout: 5000 })
    await pageSettle(page, 400)
    if (s.expect) await page.getByText(nameRe(s.expect)).first().waitFor({ timeout: 8000 })
    if (s.shot) await formShot(page, s.shot)
    if (s.then === 'escape') {
      await page.keyboard.press('Escape')
      await page.waitForTimeout(300)
    }
  },

  /** Opens the actions menu of the first row (the button in its last cell). */
  async rowMenu(page, s) {
    await page.locator(s.selector ?? 'tbody tr:first-child td:last-child button').first().click({ timeout: 5000 })
    await page.waitForTimeout(300)
    if (s.expect) await page.getByText(nameRe(s.expect)).first().waitFor({ timeout: 5000 })
    await page.keyboard.press('Escape')
    await page.mouse.click(2, 450) // a menu that ignores Esc closes on an outside click
    await page.waitForTimeout(200)
  },

  /** Picks an option of a native <select> by its visible label (filters that are not buttons). */
  async select(page, s) {
    await page.locator(s.selector ?? 'select').filter({ visible: true }).nth(s.nth ?? 0).selectOption({ label: s.option }, { timeout: 5000 })
    await pageSettle(page, 400)
    if (s.expect) await page.getByText(nameRe(s.expect)).first().waitFor({ timeout: 8000 })
  },

  async wait(page, s) {
    await page.waitForTimeout(s.ms ?? 500)
  },

  async expectText(page, s) {
    await page.getByText(nameRe(s.text)).first().waitFor({ timeout: s.timeout ?? 8000 })
  },

  /** Opens a dialog; Esc closes it; the close button closes it; then runs the inner steps in it. */
  async modal(page, s, route, run) {
    const opener = async () => {
      if (s.pre === 'rowMenu') {
        await page.locator(s.menuSelector ?? 'tbody tr:first-child td:last-child button').first().click({ timeout: 5000 })
        await page.waitForTimeout(250)
      }
      const t = await find(page, s.open, s.openKinds ?? ['button', 'link', 'text'])
      await t.click({ timeout: 5000 })
      await page.locator('[role=dialog]').first().waitFor({ timeout: 6000 })
      await pageSettle(page, 250)
    }
    await opener()
    await domChecks(page)
    await formShot(page, `modal-${alts(s.open)[0]}`)
    // Esc
    await page.keyboard.press('Escape')
    await page.waitForTimeout(400)
    if (await dialogOpen(page)) throw new Error(`"${s.open}": the dialog did not close with Esc`)
    // close button
    await opener()
    const close = await find(dialogLoc(page), s.close ?? ['Cancelar', 'Fechar', 'Close'], ['button', 'link', 'text'])
    await close.click({ timeout: 5000 })
    await page.waitForTimeout(400)
    if (await dialogOpen(page)) throw new Error(`"${s.open}": the dialog did not close with "${s.close ?? 'Cancelar'}"`)
    if (s.steps?.length) {
      await opener()
      for (const inner of s.steps) await run(inner)
      await closeAnyDialog(page)
    }
  },

  /** Submits with required fields empty (or the given partial values): an error must show, nothing may navigate away. */
  async formInvalid(page, s) {
    const scope = await scopeOf(page)
    const wasOpen = await dialogOpen(page)
    const url = page.url()
    await fillFields(scope, page, s.fill)
    const before = await errorEvidence(page)
    const btn = await find(scope, s.submit, ['button', 'link', 'text'])
    // A submit button that stays disabled until the form is valid is a valid way to refuse an invalid form.
    if (await btn.isDisabled().catch(() => false)) return
    await btn.click({ timeout: 5000 })
    await page.waitForTimeout(700)
    // The browser's own bubble is a refusal too: a form that is still invalid
    // after the click, with no navigation, was blocked before any request.
    const nativeRefused = await page.evaluate(() =>
      [...document.querySelectorAll('form')].some(f => !f.noValidate && !f.checkValidity()))
    if (nativeRefused && page.url() === url && (!wasOpen || (await dialogOpen(page)))) return
    const toast = await toastState(page)
    if (toast.ok.length) throw new Error(`invalid submit WENT THROUGH (success toast "${toast.ok[0].slice(0, 80)}")`)
    const after = await errorEvidence(page)
    const typed = s.expectError ? await page.getByText(nameRe(s.expectError)).first().isVisible().catch(() => false) : true
    if (!typed) throw new Error(`invalid submit: expected error text "${s.expectError}" not shown`)
    if (after.count <= before.count && !s.expectError) throw new Error('invalid submit: no error message, invalid field or error toast appeared')
    if (page.url() !== url) throw new Error(`invalid submit navigated away to ${page.url()}`)
    if (wasOpen && !(await dialogOpen(page))) throw new Error('invalid submit closed the dialog')
  },

  /** Submits a valid form (writes to the emulator) and checks the success feedback. */
  async formValid(page, s) {
    if (themeKey === 'dark') return // dark pass: no writes (the light pass already wrote)
    const scope = await scopeOf(page)
    const wasOpen = await dialogOpen(page)
    const url = page.url()
    await fillFields(scope, page, s.fill)
    const btn = await find(scope, s.submit, ['button', 'link', 'text'])
    acceptNativeDialogs = true
    await btn.click({ timeout: 5000 })
    if (s.confirm) {
      // A ConfirmModal asks first; confirm it with the button it names.
      await page.locator('[role=dialog]').first().waitFor({ timeout: 6000 })
      await page.waitForTimeout(900) // ConfirmModal ignores clicks for OPEN_GUARD_MS (800 ms) after opening
      const ok = await find(dialogLoc(page), s.confirm, ['button'])
      await ok.click({ timeout: 5000 })
    }
    const deadline = Date.now() + 15000
    for (;;) {
      await page.waitForTimeout(400)
      const toast = await toastState(page)
      if (toast.err.length) throw new Error(`valid submit showed an error toast: ${toast.err[0].slice(0, 120)}`)
      const typed = s.expect ? await page.getByText(nameRe(s.expect)).first().isVisible().catch(() => false) : false
      const moved = page.url() !== url
      const closed = wasOpen && !(await dialogOpen(page))
      if (typed || toast.ok.length || (!s.expect && (moved || closed))) break
      if (Date.now() > deadline) {
        acceptNativeDialogs = false
        throw new Error('valid submit: no success toast, expected text, navigation or closed dialog')
      }
    }
    acceptNativeDialogs = false
    await pageSettle(page, 300)
  }
}

const STEP_TIMEOUT = 20000
const ROUTE_TIMEOUT = 75000
const withTimeout = (promise, ms, message) =>
  Promise.race([promise, new Promise((_, rej) => setTimeout(() => rej(new Error(message)), ms))])

async function runStep(page, step, route) {
  const fn = steps[step.action]
  if (!fn) throw new Error(`unknown step "${step.action}"`)
  await fn(page, step, route, inner => runStepGuarded(page, inner, route))
}

/** Runs a step; a failure becomes a `step` failure and the run goes on. */
async function runStepGuarded(page, step, route) {
  const label = `${step.action}${step.open ? ` "${alts(step.open)[0]}"` : step.name ? ` "${alts(step.name)[0]}"` : step.submit ? ` "${alts(step.submit)[0]}"` : ''}`
  current.step = label
  current.muted = !!step.expectErrors
  if (process.env.SMOKE_VERBOSE) console.log('   step:', label)
  const before = current.failures.length
  try {
    const limit = step.action === 'seq' || step.action === 'modal' ? STEP_TIMEOUT * 3 : STEP_TIMEOUT
    await withTimeout(runStep(page, step, route), limit, `step timed out after ${limit / 1000}s`)
    current.stepsRun.push({ label, ok: true })
  } catch (err) {
    acceptNativeDialogs = false
    current.stepsRun.push({ label, ok: false })
    add('step', `${label}: ${err.message.split('\n')[0].slice(0, 240)}`)
  }
  current.muted = false
  await domChecks(page)
  if (current.failures.length > before) await shoot(page)
}

async function shoot(page) {
  const f = current.failures[current.failures.length - 1]
  try {
    const file = path.join(outDir, current.route.group, `${current.route.id}--${++shotCount}.png`)
    mkdirSync(path.dirname(file), { recursive: true })
    await page.screenshot({ path: file, fullPage: false })
    for (const x of current.failures) if (!x.shot && x.step === f.step) x.shot = path.relative(outDir, file)
  } catch {
    /* page closed */
  }
}

// ── Run ─────────────────────────────────────────────────────────────────────
async function smokeRoute(page, route) {
  current = { route, id: route.id, group: route.group, path: route.path, failures: [], stepsRun: [], formShots: [], step: 'open', _seen: new Set() }
  const rec = current
  const rows = route.rows ?? 'tbody tr'
  try {
    await page.goto(base + resolvePath(ids, route.path), { waitUntil: 'load' })
    await settle(page, { waitText: route.waitText, extraMs: 400, maxMs: 15000, report: what => add('loading', `still loading after 15 s: ${what}`) })
    await domChecks(page)
    const minRows = route.minRows ?? (route.list ? 1 : 0)
    if (minRows && (await rowCount(page, rows)) < minRows)
      add('step', `open: expected at least ${minRows} row(s), found fewer (selector "${rows}")`)
    if (route.expectText) await page.getByText(nameRe(route.expectText)).first().waitFor({ timeout: 8000 })
  } catch (err) {
    add('step', `open: ${err.message.split('\n')[0].slice(0, 240)}`)
  }
  if (rec.failures.length) await shoot(page)

  if (route.formShot) {
    current.step = 'form screenshot'
    await formShot(page, route.formShot === true ? 'form' : route.formShot).catch(() => {})
  }
  const plan = []
  if (route.list || route.listCheck) plan.push({ action: 'listRules' })
  if (route.list) plan.push({ action: 'loadMore' })
  if (route.search) plan.push({ action: 'search' })
  plan.push(...(route.smoke ?? []))
  const started = Date.now()
  for (const step of plan) {
    if (Date.now() - started > ROUTE_TIMEOUT) {
      add('step', `route budget of ${ROUTE_TIMEOUT / 1000}s exceeded; remaining steps skipped (from "${step.action}")`)
      break
    }
    await runStepGuarded(page, step, route)
    // a failed step can leave a dialog open or the page elsewhere: start the next one clean
    if (await dialogOpen(page)) await closeAnyDialog(page)
    const stuck = await dialogOpen(page)
    if (stuck) add('step', 'a dialog could not be closed with Esc; the page was reloaded')
    if (stuck || page.url() !== base + resolvePath(ids, route.path) && !route.followNavigation) {
      await page.goto(base + resolvePath(ids, route.path), { waitUntil: 'load' }).catch(() => {})
      await settle(page, { waitText: route.waitText, extraMs: 300 })
    }
  }
  report.push({ id: rec.id, group: rec.group, path: rec.path, steps: rec.stepsRun, formShots: rec.formShots, failures: rec.failures })
  current = null
}

const browser = await chromium.launch({ headless: !headed, channel: process.env.PW_CHANNEL || 'chrome' })
try {
  const key = themeKey === 'dark' ? 'dark' : 'light'
  const publicRoutes = routes.filter(r => r.public)
  const privateRoutes = routes.filter(r => !r.public)
  for (const [list, needsLogin] of [[publicRoutes, false], [privateRoutes, true]]) {
    if (!list.length) continue
    const context = await newThemedContext(browser, key)
    const page = await context.newPage()
    attachListeners(page)
    page.setDefaultTimeout(10000)
    page.setDefaultNavigationTimeout(60000)
    if (needsLogin) await login(page, base, ids)
    for (const route of list) {
      process.stdout.write(`[smoke] ${route.group}/${route.id} ... `)
      await smokeRoute(page, route)
      const r = report[report.length - 1]
      console.log(r.failures.length ? `${r.failures.length} failure(s)` : 'ok')
      writeReport() // keep the report current if the run is interrupted
    }
    await context.close()
  }
} finally {
  await browser.close()
}

// ── Report ──────────────────────────────────────────────────────────────────
function writeReport() {
mkdirSync(outDir, { recursive: true })
const name = themeKey === 'dark' ? `${groupArg}-dark` : groupArg
const total = report.reduce((n, r) => n + r.failures.length, 0)
const lines = [`# UI smoke — ${groupArg}`, '', `${report.length} route(s), ${report.reduce((n, r) => n + r.steps.length, 0)} step(s), ${total} failure(s), ${formShots} form screenshot(s). Base ${base}, theme ${themeKey}.`, '']
const byKind = {}
for (const r of report) for (const f of r.failures) byKind[f.kind] = (byKind[f.kind] ?? 0) + 1
lines.push('Failures by kind: ' + (Object.entries(byKind).map(([k, n]) => `${k} ${n}`).join(', ') || 'none'), '')
for (const r of report) {
  const okSteps = r.steps.filter(s => s.ok).length
  lines.push(`## ${r.id} (${r.path}) — ${r.failures.length ? 'FAIL' : 'ok'} — steps ${okSteps}/${r.steps.length}`)
  for (const f of r.failures) {
    lines.push(`- **${f.kind}** [${f.step}] ${f.message}${f.evidence ? ` — ${f.evidence}` : ''}${f.shot ? ` (${f.shot})` : ''}`)
  }
  lines.push('')
}
writeFileSync(path.join(outDir, `${name}.md`), lines.join('\n'))
writeFileSync(path.join(outDir, `${name}.json`), JSON.stringify({ base, theme: themeKey, report }, null, 2))
return total
}
const totalFailures = writeReport()
console.log(`\n${report.length} routes, ${totalFailures} failure(s). Report: ${path.join(outDir, `${themeKey === 'dark' ? `${groupArg}-dark` : groupArg}.md`)}`)
if (totalFailures) process.exit(1)
