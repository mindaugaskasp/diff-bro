#!/usr/bin/env node
// Walks a surface through every theme and MEASURES it, rather than leaving a
// reviewer to eyeball fourteen pictures. For every theme it reads the COMPUTED
// colours off the live DOM and reports the contrast of each pair that carries
// meaning — which is the check docs/standards.md asks for ("assert the
// measurable thing — a bounding box, a computed style, a contrast ratio").
//
// check-theme-depth.mjs already holds the token-level floors. This is the other
// half: what a specific new surface actually renders once the tokens are
// composed, including the pairs a static scan cannot see (a label on a chip
// whose background is a color-mix, a disabled control, a scrolled list).
//
// Runs INSIDE the container via `make theme-sweep`, for the same reason as the
// screenshots: Playwright's _electron cannot launch this Electron on macOS.

import { mkdtempSync, existsSync, rmSync, writeFileSync } from 'node:fs'
import { execFileSync, spawn } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { generateKeyPairSync } from 'node:crypto'
import { createRequire } from 'node:module'
import { _electron as electron } from '@playwright/test'
import { THEMES as ALL_THEMES } from '../src/Modules/Settings/Domain/Theme/themes.ts'

/* global document, getComputedStyle, window -- inside page.evaluate only */

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const MAIN = join(ROOT, 'build', 'main', 'index.js')
// The app's OWN Electron, the way the launcher would reach it — process.execPath
// here is node, which would run the main bundle as a plain script.
const ELECTRON = createRequire(import.meta.url)('electron')

// The app's own list, so a new theme cannot ship unswept. Labels: the Settings
// buttons are named after them.
const THEMES = ALL_THEMES.map((t) => t.label)

// The floors the repo already runs on. Declared PER PROBE rather than guessed
// from the label: a regex over the probe name once matched "field label" to the
// non-text floor by accident, which is how a real failure would go quiet.
//   4.5 — anything the reader must read
//   3.0 — a keyline, an icon, and --text-dim micro-labels: check-theme-depth.mjs
//         pins `dim/panel` at 3.0 as a deliberate, ratcheted contract (line 134),
//         so holding this sweep to 4.5 there would contradict the repo's own gate
const TEXT = 4.5
const DIM = 3
// A panel keyline is a separator, not a mark: --border sits at 1.11 against the
// panel on the quietest themes (check-theme-depth.mjs `border/panel`), and is a
// hard rule only on contrast and beacon. Holding it to DIM here would fail
// twelve themes for a line that is doing exactly its job.
const SEPARATOR = 1.11
// The resting-to-hovered face step; the bar is .btn's own shipped hover (1.16 on sepia).
const HOVER_STEP = 1.15

async function pickMenuItem(page, top, label) {
  await page.locator('.menubar').getByRole('button', { name: top, exact: true }).click()
  await page.locator('.menubar .menu > .dropdown').getByText(label, { exact: true }).click()
}

async function showPanel(page, panel) {
  const item = page.locator(`.sidebar-nav [data-value="${panel}"]`)
  if ((await item.getAttribute('aria-pressed')) !== 'true') await item.click()
}

// Measured in the renderer. Walks up for the first OPAQUE background and
// composites the translucent layers back down, because a chip on a card on a
// dialog is three layers deep and only the composite is what the eye sees.
// Passed as a function, never eval'd — rule 8.
function measureProbes({ selectors, baseline = {} }) {
  // Chromium resolves color-mix() to `color(srgb 0.2 0.7 0.3)` — 0-1 floats —
  // rather than rgb() with 0-255 ints, by version. Reading those as 0-255 makes
  // every mixed colour look near-black, which is exactly the false failure this
  // sweep is meant not to produce. check-theme-depth.mjs handles both too.
  const parse = (s) => {
    const nums = (String(s).match(/[\d.]+/g) ?? []).map(Number)
    if (!/^color\(/.test(String(s).trim())) return nums
    return nums.map((n, i) => (i < 3 ? n * 255 : n))
  }
  const lum = ([r, g, b]) => {
    const f = (v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
  }
  const over = (fg, bg) => {
    const a = fg.length > 3 ? fg[3] : 1
    return [0, 1, 2].map((i) => fg[i] * a + bg[i] * (1 - a))
  }
  const ratio = (a, b) => {
    const [hi, lo] = [lum(a), lum(b)].sort((m, n) => n - m)
    return Number(((hi + 0.05) / (lo + 0.05)).toFixed(2))
  }
  const groundOf = (el) => {
    const stack = []
    let node = el
    while (node) {
      const p = parse(getComputedStyle(node).backgroundColor)
      if (p.length >= 3 && (p.length < 4 || p[3] > 0)) {
        if (p.length < 4 || p[3] > 0.99) {
          return stack.reduce((acc, layer) => over(layer, acc), p.slice(0, 3))
        }
        stack.push(p)
      }
      node = node.parentElement
    }
    return stack.reduce((acc, layer) => over(layer, acc), [255, 255, 255])
  }
  // An underline drawn as an inset box-shadow: its colour leads the computed value.
  const shadowColour = (cs) => parse(cs.boxShadow.match(/^(rgba?|color)\([^)]*\)/)?.[0] ?? '')
  const measure = (key, selector) => {
    const el = document.querySelector(selector)
    if (!el) return null
    const cs = getComputedStyle(el)
    const behind = groundOf(el.parentElement ?? el)
    const own = parse(cs.backgroundColor)
    const surface = own.length >= 3 && (own.length < 4 || own[3] > 0) ? over(own, behind) : behind
    const against = (colour) => (colour.length >= 3 ? ratio(over(colour, surface), surface) : null)
    const hasBorder = parseFloat(cs.borderTopWidth) > 0
    return {
      text: ratio(over(parse(cs.color), surface), surface),
      border: against(hasBorder ? parse(cs.borderTopColor) : []),
      shadow: against(shadowColour(cs)),
      outline: against(cs.outlineStyle === 'none' ? [] : parse(cs.outlineColor)),
      face: surface,
      step: baseline[key] ? ratio(baseline[key], surface) : null
    }
  }
  return Object.fromEntries(Object.entries(selectors).map(([k, sel]) => [k, measure(k, sel)]))
}

const realKey = () => ({
  sign: generateKeyPairSync('ed25519').publicKey.export({ type: 'spki', format: 'pem' }),
  box: generateKeyPairSync('x25519').publicKey.export({ type: 'spki', format: 'pem' })
})

async function closeSnippetTab(page) {
  await page.locator('.diff-tabs .tab.active .tab-close').click()
  const ask = page.getByRole('dialog', { name: 'Close snippet?' })
  const asked = await ask.waitFor({ timeout: 2000 }).then(
    () => true,
    () => false
  )
  if (asked) await ask.getByRole('button', { name: 'Close it' }).click()
  await page.getByRole('region', { name: 'New snippet' }).waitFor({ state: 'detached' })
}

// Esc no longer closes Settings (#235); its Close button does.
// Settings ignores Escape, and asks about unsaved changes on Close: save them when there are any.
async function closeSettingsDialog(page) {
  const dlg = page.getByRole('dialog', { name: 'Settings', exact: true })
  const actions = dlg.locator(':scope > .dialog-actions')
  const save = actions.getByRole('button', { name: 'Save', exact: true })
  const button = (await save.isEnabled()) ? save : actions.getByRole('button', { name: 'Close' })
  await button.click()
  await dlg.waitFor({ state: 'detached' })
}

async function setTheme(page, label) {
  await pickMenuItem(page, 'File', 'Settings…')
  const dlg = page.getByRole('dialog', { name: 'Settings', exact: true })
  await dlg.getByRole('button', { name: `Use the ${label} theme` }).click()
  const save = dlg.locator(':scope > .dialog-actions .btn-primary')
  if (await save.isEnabled()) await save.click()
  await closeSettingsDialog(page)
}

// Leaves a structure diff on screen: its status band is the only one carrying
// all three counts (added / changed / removed) at once.
async function loadStructureDiff(page) {
  await page.getByRole('button', { name: 'Paste mode' }).click()
  await page
    .getByPlaceholder('Paste or type the original text')
    .fill('{\n  "a": 1,\n  "b": 2,\n  "gone": 3\n}')
  await page
    .getByPlaceholder('Paste or type the changed text')
    .fill('{\n  "a": 9,\n  "b": 2,\n  "added": 4\n}')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  // The display toggles live behind the View button now.
  await page
    .locator('.toolbar')
    .getByRole('button', { name: /^View\b/ })
    .click()
  await page.getByRole('checkbox', { name: 'Structure' }).check()
  await page.keyboard.press('Escape')
  await page.locator('.status-band').waitFor()
}

// Any dialog the clear raised has to go too, or its backdrop swallows the
// clicks the NEXT surface makes and the sweep dies three surfaces later.
async function clearComparison(page) {
  const close = page.locator('.diff-tabs .tab.active .tab-close')
  if (await close.isVisible().catch(() => false)) {
    await close.click()
    const confirm = page.getByRole('dialog', { name: 'Close comparison?' })
    if (await confirm.isVisible().catch(() => false)) {
      await confirm.getByRole('button', { name: 'Close it' }).click()
    }
  }
  const backdrop = page.locator('.dialog-backdrop')
  while (await backdrop.count()) {
    await page.keyboard.press('Escape')
    await backdrop.first().waitFor({ state: 'detached' })
  }
  await page.locator('.monaco-diff-editor, .waiting').waitFor({ state: 'detached' })
}

async function openWithFile(userDataDir, path) {
  const env = { ...process.env }
  delete env.ELECTRON_RUN_AS_NODE
  await new Promise((resolve) => {
    const child = spawn(ELECTRON, [MAIN, `--user-data-dir=${userDataDir}`, path], {
      env,
      stdio: 'ignore'
    })
    child.on('exit', resolve)
    setTimeout(resolve, 8000)
  })
}

let openedFiles = null
function openedFixtures() {
  if (openedFiles) return openedFiles
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-sweep-open-'))
  openedFiles = { dir, first: join(dir, 'config.yaml'), second: join(dir, 'config.prod.yaml') }
  writeFileSync(openedFiles.first, 'service:\n  port: 8080\n')
  writeFileSync(openedFiles.second, 'service:\n  port: 443\n')
  return openedFiles
}

async function closeOpenedTabs(page) {
  const opened = page.getByRole('region', { name: 'New snippet' })
  while (await opened.count()) {
    await page.locator('.diff-tabs .tab.active .tab-close').click()
    const ask = page.getByRole('dialog', { name: 'Close snippet?' })
    if (
      await ask.waitFor({ timeout: 1500 }).then(
        () => true,
        () => false
      )
    ) {
      await ask.getByRole('button', { name: 'Close it' }).click()
    }
    await page.waitForTimeout(150)
  }
}

async function showTourOffer(page) {
  await pickMenuItem(page, 'Help', 'Tours…')
  await page.locator('[data-tour-row="core"] .btn').click()
  await page.locator('.sample-offer').waitFor()
}

// The registry ships no release tour, so a fixture is pushed into the store.
const RELEASE_FIXTURE = {
  id: 'fixture-release',
  introducedIn: '0.10.0',
  release: true,
  nameKey: 'onboarding.snippets.new.title',
  summaryKey: 'onboarding.snippets.new.body',
  hue: 'snippet',
  icon: 'code',
  labelKey: 'onboarding.snippets.label',
  steps: [{ id: 'new', advanceOn: 'fixture-never', target: '[data-tour="snippet-new"]' }]
}
const shipReleaseTour = (page, { offered }) =>
  page.evaluate(
    ({ tour, offered }) => {
      const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
      const store = pinia._s.get('onboarding')
      if (!store.tourOf(tour.id)) store.registry.push(tour)
      store.known = []
      store.tours = { ...store.tours, core: 'done' }
      store.version = offered ? globalThis.api.appVersion : '0.9.0'
    },
    { tour: RELEASE_FIXTURE, offered }
  )

async function showReleaseCard(page) {
  await shipReleaseTour(page, { offered: false })
  await page.locator('[data-release-card]').waitFor()
}

async function showToursPage(page) {
  await shipReleaseTour(page, { offered: true })
  await pickMenuItem(page, 'Help', 'Tours…')
  await page.locator('[data-tour-row="fixture-release"] .new-badge').waitFor()
}

// The profile starts with tips off so no other surface carries one.
const bringDailyTip = (page) =>
  page.evaluate(() => {
    const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
    const store = pinia._s.get('onboarding')
    store.tips = { ...store.tips, on: true, seen: [], known: [], shownOn: null }
    store.noteFront(store.today())
  })
const putTipsAway = (page) =>
  page.evaluate(() => {
    const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
    pinia._s.get('onboarding').setShowTips(false)
  })

async function showDailyTip(page) {
  await bringDailyTip(page)
  await page.locator('.daily-tip').waitFor()
}

async function showTipShowMe(page) {
  await showDailyTip(page)
  await page.locator('.daily-tip').getByRole('button', { name: 'Show me' }).click()
  await page.locator('.tip-note').waitFor()
}

async function showSaveStep(page) {
  await showTourOffer(page)
  await page.locator('.sample-offer').getByRole('button', { name: 'Load them for me' }).click()
  await page.locator('.coach-mark').waitFor()
}

// The saved sample would fill the Diffs section that sidebar-affordances needs empty.
const forgetSavedSamples = (page) =>
  page.evaluate(() => {
    const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
    const vault = pinia._s.get('vault')
    for (const entry of vault.entries.filter((e) => e.tags?.includes('example'))) {
      vault.remove(entry.id)
    }
  })

// The sample tab never asks to close, so the starting structure diff returns.
async function leaveTour(page) {
  const skip = page.locator('.coach-mark').getByRole('button', { name: 'Skip' })
  if (await skip.count()) await skip.click()
  await forgetSavedSamples(page)
  await page.locator('.diff-tabs .tab.active .tab-close').click()
  await page.locator('.status-band').waitFor()
}

async function finishCoreTour(page) {
  await showSaveStep(page)
  await page.locator('[data-tour="save"]').click()
  const dialog = page.getByRole('dialog', { name: 'Save diff' })
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()
  await dialog.waitFor({ state: 'detached' })
  await page.locator('.usb-top input[type="search"]').fill('conf')
  await page.locator('.tour-done').waitFor()
}

async function startFollowOnTour(page, name) {
  await finishCoreTour(page)
  await page.locator('.tour-done').getByRole('button', { name, exact: true }).click()
  await page.locator('.coach-mark').waitFor()
}

async function showBlankStep(page) {
  await startFollowOnTour(page, 'Snippets')
  await page.locator('[data-tour="snippet-new"]').click()
  await page.locator('.coach-mark .cm-token').first().waitFor()
}

async function showDropZone(page) {
  await startFollowOnTour(page, 'Diagrams')
  await page
    .locator('.snippets-section .row')
    .filter({ has: page.locator('.nm', { hasText: /^Example — Mermaid diagram$/ }) })
    .locator('.entry')
    .click()
  await page.locator('#toolbar-doc-actions').getByRole('button', { name: 'Compare with…' }).click()
  await page.locator('.target-ring.zone').waitFor()
}

// Twenty themes of leftover tour tabs would fill the strip.
async function leaveFollowOnTour(page) {
  await page.locator('.coach-mark').getByRole('button', { name: 'Skip' }).click()
  await forgetSavedSamples(page)
  const opened = page.locator('.diff-tabs .tab', {
    hasText: /config-v1\.json|Example —|Untitled/
  })
  while (await opened.count()) {
    await opened.first().click()
    await page.locator('.diff-tabs .tab.active .tab-close').click()
    const ask = page.getByRole('dialog')
    const asked = await ask.waitFor({ timeout: 800 }).then(
      () => true,
      () => false
    )
    if (asked)
      await ask
        .getByRole('button', { name: /^Close/ })
        .first()
        .click()
    await page.waitForTimeout(150)
  }
  await page.locator('.status-band').waitFor()
}

// Each surface: how to open it, and the pairs that carry meaning once open.
const LOCKFILE = (version) =>
  JSON.stringify(
    {
      lockfileVersion: 3,
      packages: {
        '': { dependencies: { vue: '^3.4.0' } },
        'node_modules/vue': { version, license: 'MIT' },
        'node_modules/@vue/shared': { version }
      }
    },
    null,
    2
  )

// The merge view has no entry point inside the app: it exists because git
// launched the tool. So the sweep makes a real conflict once and drives a real
// `git mergetool` at it for each theme, cancelling out again so the file — and
// the repo — are left exactly as git wrote them.
let conflicted = null

function mergeConflictRepo() {
  if (conflicted) return conflicted
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-sweep-merge-'))
  const env = {
    ...process.env,
    GIT_AUTHOR_NAME: 'T',
    GIT_AUTHOR_EMAIL: 't@e',
    GIT_COMMITTER_NAME: 'T',
    GIT_COMMITTER_EMAIL: 't@e'
  }
  const git = (...args) => execFileSync('git', args, { cwd: dir, env })
  const file = join(dir, 'config.yml')
  git('init', '-q', '-b', 'main')
  writeFileSync(file, 'service: diff-engine\nreplicas: 3\nregion: eu-west-1\nkeep: yes\n')
  git('add', '.')
  git('commit', '-qm', 'base')
  git('checkout', '-qb', 'feature')
  writeFileSync(file, 'service: diff-engine\nreplicas: 9\nregion: eu-west-1\nkeep: yes\n')
  git('commit', '-qam', 'theirs')
  git('checkout', '-q', 'main')
  writeFileSync(file, 'service: diff-engine\nreplicas: 5\nregion: us-east-1\nkeep: yes\n')
  git('commit', '-qam', 'ours')
  try {
    git('merge', 'feature')
  } catch {
    // Expected: this is the conflict the surface is for.
  }
  conflicted = { dir, file }
  return conflicted
}

async function openMerge(page, userDataDir) {
  const { dir, file } = mergeConflictRepo()
  const env = { ...process.env }
  delete env.ELECTRON_RUN_AS_NODE
  await new Promise((resolve) => {
    const child = spawn(
      ELECTRON,
      [MAIN, `--user-data-dir=${userDataDir}`, 'mergetool', file, file, file],
      { cwd: dir, env, stdio: 'ignore' }
    )
    child.on('exit', resolve)
    setTimeout(resolve, 8000)
  })
  // The launcher window has been up by now, and the merge arrives through a
  // SECOND process whose focus() does not reliably raise the main window under
  // the container's window manager — leaving it occluded, producing no frames,
  // and hanging the screenshot rather than failing it.
  await page.bringToFront()
  await page.locator('.merge-view').waitFor({ timeout: 20000 })
  await page.locator('.merge-word-theirs').first().waitFor({ timeout: 10000 })
}

// A SECOND repository, with three text conflicts and one binary, so the
// conflicts list has a row in each of its three states to measure.
//
// A FRESH one per theme, unlike mergeConflictRepo's single cached tree: this
// surface ANSWERS a row to produce the settled state, and main keeps its
// resolved set per repository root — so a reused tree would open the second
// theme with that row already done and no button left to press.
const walked = []
function mergeWalkRepo() {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-sweep-walk-'))
  const env = {
    ...process.env,
    GIT_AUTHOR_NAME: 'T',
    GIT_AUTHOR_EMAIL: 't@e',
    GIT_COMMITTER_NAME: 'T',
    GIT_COMMITTER_EMAIL: 't@e'
  }
  const git = (...args) => execFileSync('git', args, { cwd: dir, env })
  const names = ['config.yml', 'deploy.yml', 'values.yml']
  const write = (name, replicas) =>
    writeFileSync(join(dir, name), `service: diff-engine\nreplicas: ${replicas}\n`)
  const blob = (byte) => writeFileSync(join(dir, 'logo.png'), Buffer.from([0x89, 0x50, 0x00, byte]))
  git('init', '-q', '-b', 'main')
  for (const name of names) write(name, 3)
  blob(1)
  git('add', '.')
  git('commit', '-qm', 'base')
  git('checkout', '-qb', 'feature')
  for (const name of names) write(name, 9)
  blob(2)
  git('commit', '-qam', 'theirs')
  git('checkout', '-q', 'main')
  for (const name of names) write(name, 5)
  blob(3)
  git('commit', '-qam', 'ours')
  try {
    git('merge', 'feature')
  } catch {
    // Expected: this is the conflict the surface is for.
  }
  walked.push(dir)
  return { dir, file: join(dir, 'config.yml') }
}

async function openConflictList(page, userDataDir) {
  const { dir, file } = mergeWalkRepo()
  const env = { ...process.env }
  delete env.ELECTRON_RUN_AS_NODE
  await new Promise((resolve) => {
    const child = spawn(
      ELECTRON,
      [MAIN, `--user-data-dir=${userDataDir}`, 'mergetool', file, file, file],
      { cwd: dir, env, stdio: 'ignore' }
    )
    child.on('exit', resolve)
    setTimeout(resolve, 8000)
  })
  await page.bringToFront()
  await page.getByTestId('conflicts-dialog').waitFor({ timeout: 20000 })
  // One row settled, so the done ink has something to measure.
  await page.getByTestId('conflict-row-values.yml').hover()
  await page.getByTestId('conflict-theirs-values.yml').click()
  await page.locator('.cf-row.done').first().waitFor({ timeout: 10000 })
}

async function openSettingsPage(page, group, name) {
  await pickMenuItem(page, 'File', 'Settings…')
  const dlg = page.getByRole('dialog', { name: 'Settings' })
  await dlg.waitFor()
  const item = dlg.locator('.settings-nav').getByRole('button', { name, exact: true })
  if (!(await item.isVisible())) await dlg.getByRole('button', { name: group, exact: true }).click()
  await item.click()
  return dlg
}
const openLanguagesPane = (page) => openSettingsPage(page, 'Integrations', 'Languages')
const openClaudePane = (page) => openSettingsPage(page, 'Integrations', 'Claude')
const openNetworkPane = (page) => openSettingsPage(page, 'Integrations', 'Network')

async function enablePythonInSettings(page, app) {
  const python = execFileSync('/bin/sh', ['-c', 'command -v python3']).toString().trim()
  await app.evaluate(({ dialog }, path) => {
    dialog.showMessageBox = async () => ({ response: 1 })
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [path] })
  }, python)
  const settings = await openLanguagesPane(page)
  const pythonRow = settings.locator('.lang-row', { hasText: 'Python' })
  if (!(await pythonRow.getByRole('checkbox').isChecked())) {
    await pythonRow.getByRole('checkbox').click()
  }
  await settings.locator('.lang-row:not(.is-off) .lang-version').waitFor()
  return { settings, pythonRow }
}

// A real failing run, so the pane is measured with stderr on its wash.
async function openRunPane(page, { app }) {
  await enablePythonInSettings(page, app)
  await closeSettingsDialog(page)
  await showPanel(page, 'snippets')
  await page.locator('[data-tour="snippet-new"]').click()
  const doc = page.getByRole('region', { name: 'New snippet' })
  await doc.locator('.monaco-editor').first().click()
  await page.keyboard.insertText('#!/usr/bin/env python3\nprint("ok")\nraise ValueError("nope")')
  const run = page.locator('#toolbar-doc-actions').getByRole('button', { name: 'Run', exact: true })
  await run.click()
  await page.locator('.run-state.failed').waitFor()
}

async function openRunGutter(page, ctx) {
  await openRunPane(page, ctx)
  await page.locator('.snippet-doc:visible .line-numbers').filter({ hasText: /^2$/ }).hover()
  await page.locator('.run-gutter').waitFor()
}

// Retried while the grant the pane just signed is still on its way to disk.
async function proposeOverMcp(userDataDir) {
  const env = { ...process.env }
  delete env.ELECTRON_RUN_AS_NODE
  const call = {
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: {
      name: 'propose_snippet',
      arguments: {
        name: 'Rollback',
        content: 'kubectl rollout undo',
        note: 'The inverse of the deploy'
      }
    }
  }
  for (let attempt = 0; attempt < 10; attempt++) {
    const child = spawn(
      ELECTRON,
      [MAIN, `--user-data-dir=${userDataDir}`, '--use-mock-keychain', 'mcp'],
      {
        env
      }
    )
    let out = ''
    child.stdout.on('data', (d) => (out += d))
    child.stdin.end(`${JSON.stringify(call)}\n`)
    await new Promise((resolve) => child.on('exit', resolve))
    if (out.includes('proposalId')) return
    await new Promise((resolve) => setTimeout(resolve, 300))
  }
  throw new Error('diffbro mcp never accepted the proposal')
}

let claudeInboxSeeded = false
async function seedClaudeInbox(page, userDataDir) {
  if (claudeInboxSeeded) return
  const dlg = await openClaudePane(page)
  await dlg.getByLabel('Enable Claude MCP connection').check()
  await dlg.getByRole('alertdialog').getByRole('button', { name: 'Enable', exact: true }).click()
  await dlg.getByLabel('Offer new snippets').check()
  await closeSettingsDialog(page)
  await proposeOverMcp(userDataDir)
  claudeInboxSeeded = true
}

// Three proposals without the MCP round trip, and the real inbox put back after.
async function fakeProposals(page) {
  await page.evaluate(() => {
    const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
    const claude = pinia._s.get('claude')
    globalThis.sweepInbox = claude.inbox
    claude.inbox = ['Rollback', 'Restart api', 'Drain a node'].map((name, i) => ({
      id: `sweep-${i}`,
      kind: 'snippet',
      name,
      tags: []
    }))
  })
  await showPanel(page, 'snippets')
  await page.locator('.proposals .pg-head .btn-ghost').waitFor()
}
const restoreProposals = (page) =>
  page.evaluate(() => {
    const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
    pinia._s.get('claude').inbox = globalThis.sweepInbox ?? []
  })

async function patchLan(page, patch) {
  await page.evaluate((p) => {
    const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
    Object.assign(pinia._s.get('lan'), p)
  }, patch)
}

const NEARBY_PEERS = [
  { fp: 'b'.repeat(64), name: 'Ben Okafor', isTrusted: false, version: 2 },
  { fp: 'c'.repeat(64), name: 'Chen Liu', isTrusted: false, version: 1 }
]

const SURFACES = [
  {
    name: 'lan-confirm',
    open: async (page) => {
      const pairing = { id: 'x', role: 'holder', stage: 'confirm', name: 'Ana', confirm: '4F7K' }
      await patchLan(page, { pairing: { ...pairing, expiresAt: Date.now() + 100_000 } })
      await page.getByTestId('lan-confirm-code').waitFor()
    },
    close: async (page) => {
      await patchLan(page, { pairing: null })
      await page.getByTestId('lan-confirm-code').waitFor({ state: 'detached' })
    },
    probes: {
      'confirm code': ['[data-testid="lan-confirm-code"] .code', TEXT],
      note: ['.show-code .dialog-note', TEXT]
    }
  },
  {
    name: 'lan-add-code',
    open: async (page) => {
      const pairing = { id: 'x', role: 'adder', stage: 'enter-code', fp: 'b'.repeat(64), name: 'A' }
      await patchLan(page, { pairing })
      await page.getByTestId('lan-code-input').fill('k7m')
      await page.locator('.code-boxes:focus-within .code-cell.is-next').waitFor()
    },
    close: async (page) => {
      await patchLan(page, { pairing: null })
      await page.getByTestId('lan-code-input').waitFor({ state: 'detached' })
    },
    probes: {
      'typed character': ['.code-boxes .code-cell', TEXT],
      'empty box edge': ['.code-group:last-child .code-cell:last-child', DIM, 'border'],
      'next box outline': ['.code-boxes:focus-within .code-cell.is-next', DIM, 'border']
    }
  },
  {
    name: 'share-nearby',
    open: async (page) => {
      await page.getByRole('button', { name: 'Paste mode' }).click()
      await page.getByPlaceholder('Paste or type the original text').fill('a\n')
      await page.getByPlaceholder('Paste or type the changed text').fill('b\n')
      await page.getByRole('button', { name: 'Compare', exact: true }).click()
      await page.getByRole('button', { name: 'Share', exact: true }).click()
      const save = page.getByRole('dialog', { name: 'Share diff — step 1 of 2: save it' })
      await save.getByRole('button', { name: 'Next: choose recipient' }).click()
      await patchLan(page, { isEnabled: true, isOnline: true, peers: NEARBY_PEERS })
      await page.getByTestId('share-nearby').waitFor()
    },
    close: async (page) => {
      await page.keyboard.press('Escape')
      await page.getByTestId('share-nearby').waitFor({ state: 'detached' })
      await clearComparison(page)
    },
    probes: {
      heading: ['.nearby-head', TEXT],
      name: ['.nearby-row:not(.off) .rc-name', TEXT],
      'needs update': ['.nearby-row.off .rc-net', DIM]
    }
  },
  {
    name: 'settings-network',
    open: async (page) => {
      await openNetworkPane(page)
      await page.locator('.network-settings').waitFor()
    },
    close: async (page) => {
      await closeSettingsDialog(page)
    },
    probes: {
      'switch label': ['.network-settings .setting-toggle', TEXT],
      'switch note': ['.network-settings .dialog-note', TEXT],
      'name field': ['.network-settings .name-row input', TEXT]
    }
  },
  {
    name: 'lan-bell-empty',
    open: async (page) => {
      await page.evaluate(() => window.api.updateSharing({ hasPopups: false }))
      await page.getByTestId('lan-bell').click()
      await page.locator('.notifications').waitFor()
    },
    close: async (page) => {
      await page.mouse.click(5, 300)
      await page.locator('.notifications').waitFor({ state: 'detached' })
      await page.evaluate(() => window.api.updateSharing({ hasPopups: true }))
    },
    probes: {
      'list title': ['.notifications .title', TEXT],
      'popups off': ['.notifications .meta', TEXT],
      'nothing waiting': ['.notifications .empty', TEXT]
    }
  },
  {
    name: 'save-diff-insecure',
    open: async (page) => {
      await page.getByRole('button', { name: 'Paste mode' }).click()
      await page.getByPlaceholder('Paste or type the original text').fill('a\n')
      await page.getByPlaceholder('Paste or type the changed text').fill('b\n')
      await page.getByRole('button', { name: 'Compare', exact: true }).click()
      await page.getByRole('button', { name: 'Save', exact: true }).click()
      const dlg = page.getByRole('dialog', { name: 'Save diff' })
      await dlg.getByRole('checkbox', { name: /Secure/ }).uncheck()
    },
    close: async (page) => {
      const dlg = page.getByRole('dialog', { name: 'Save diff' })
      await dlg.getByRole('button', { name: 'Cancel' }).click()
      await dlg.waitFor({ state: 'detached' })
      await clearComparison(page)
    },
    probes: {
      'expiry, disabled': ['.dialog select:disabled', DIM],
      note: ['.secure-note span:not(.off)', TEXT]
    }
  },
  {
    name: 'sidebar-notice',
    open: async (page) => {
      await showPanel(page, 'snippets')
      const row = page.locator('li.row', { hasText: 'Example — Mermaid diagram' }).first()
      await row.hover()
      await row.getByRole('button', { name: 'Copy to clipboard' }).click()
      await page.locator('.sidebar-notice').waitFor()
    },
    close: async (page) => {
      await page.mouse.move(0, 0)
      await page.locator('.sidebar-notice').waitFor({ state: 'detached' })
    },
    probes: {
      notice: ['.sidebar-notice', TEXT]
    }
  },
  {
    name: 'menu-strip',
    open: async (page) => {
      await page.locator('.menubar').getByRole('button', { name: 'File', exact: true }).click()
      await page.locator('.menubar .dropdown').waitFor()
    },
    close: async (page) => {
      await page.keyboard.press('Escape')
      await page.locator('.menubar .dropdown').waitFor({ state: 'detached' })
    },
    probes: {
      'menu name': ['.menubar .btn:not(.active)', TEXT],
      'open menu name': ['.menubar .btn.active', TEXT]
    }
  },
  {
    name: 'settings-languages',
    open: async (page) => {
      await openLanguagesPane(page)
      await page.locator('.lang-row.is-off').first().waitFor()
    },
    close: async (page) => {
      await closeSettingsDialog(page)
    },
    probes: {
      'language name': ['.lang-row .setting-toggle', TEXT],
      'program path field, off': ['.lang-row.is-off .lang-path', TEXT],
      'Browse…, off': ['.lang-row.is-off .lang-browse', TEXT],
      'stop after label': ['.lang-row .lang-limit', TEXT],
      'stop after minutes': ['.lang-row .lang-minutes', TEXT]
    }
  },
  {
    name: 'settings-program-menu',
    open: async (page, { app }) => {
      const { pythonRow } = await enablePythonInSettings(page, app)
      await pythonRow.getByRole('button', { name: 'Found on this computer' }).click()
      await page.locator('.program-menu').waitFor()
    },
    close: async (page) => {
      await page.keyboard.press('Escape')
      await page.locator('.program-menu').waitFor({ state: 'detached' })
      await closeSettingsDialog(page)
    },
    probes: {
      'program path field, on': ['.lang-row:not(.is-off) .lang-path', TEXT],
      'version in the field': ['.lang-row:not(.is-off) .lang-version', TEXT],
      chevron: ['.lang-row:not(.is-off) .lang-chevron', DIM],
      'found version': ['.program-menu .popover-row .version', TEXT],
      'found path': ['.program-menu .popover-row .path', TEXT],
      'Find again': ['.program-menu .popover-row[role="menuitem"]', TEXT],
      'current mark': ['.program-menu .mark.is-current', DIM]
    }
  },
  {
    name: 'run-pane',
    open: openRunPane,
    close: async (page) => {
      await page
        .getByRole('region', { name: 'Output' })
        .getByRole('button', { name: 'Close' })
        .click()
      await closeSnippetTab(page)
    },
    probes: {
      output: ['.run-out', TEXT],
      'error text': ['.run-err', TEXT],
      details: ['.run-details', TEXT],
      'state word': ['.run-state', TEXT],
      'failed icon': ['.run-state.failed svg', DIM]
    }
  },
  {
    name: 'run-gutter',
    open: openRunGutter,
    close: async (page) => {
      await page.mouse.move(0, 0)
      await page
        .getByRole('region', { name: 'Output' })
        .getByRole('button', { name: 'Close' })
        .click()
      await closeSnippetTab(page)
    },
    probes: { 'play icon': ['.run-gutter svg', DIM] }
  },
  {
    name: 'snippet-inline-edit',
    open: async (page) => {
      await showPanel(page, 'snippets')
      await page.locator('li.row', { hasText: 'Example — Claude review' }).first().click()
      const area = page.locator('.snippet-doc:visible .editor-area')
      await area.hover()
      await page.locator('.edit-cue').waitFor()
    },
    close: async (page) => {
      await page.mouse.move(0, 0)
      await page.locator('.diff-tabs .tab.active .tab-close').click()
      await page.locator('.edit-cue').waitFor({ state: 'detached' })
    },
    probes: {
      'click-to-edit cue': ['.edit-cue', TEXT],
      'cue keyline': ['.edit-cue', DIM, 'border'],
      'hover ring': ['.editor-area:not(.editing) .editor', DIM, 'outline']
    }
  },
  {
    name: 'snippet-format',
    open: async (page) => {
      await showPanel(page, 'snippets')
      await page.locator('li.row', { hasText: 'Example — Claude review' }).first().click()
      await page.locator('#toolbar-doc-actions .btn-select').waitFor()
    },
    close: async () => {},
    probes: {
      'type select label': ['#toolbar-doc-actions .btn-select select', TEXT],
      'type select chevron': ['#toolbar-doc-actions .btn-select .app-icon', DIM],
      'Format label': ['#toolbar-doc-actions .btn-select + .btn', TEXT],
      'select, hovered': ['#toolbar-doc-actions .btn-select select', HOVER_STEP, 'step', 'hover'],
      'select label, hovered': ['#toolbar-doc-actions .btn-select select', TEXT, 'text', 'hover']
    }
  },
  {
    name: 'snippet-tag-chips',
    open: async (page) => {
      await showPanel(page, 'snippets')
      await page.locator('li.row', { hasText: 'Example — Claude review' }).first().click()
      const doc = page.locator('.snippet-doc:visible')
      await doc.getByRole('button', { name: 'Add tag' }).click()
      await doc.locator('.tag-pop').waitFor()
    },
    close: async (page) => {
      // Nothing was changed, so its tab closes without asking.
      await page.locator('.diff-tabs .tab.active .tab-close').click()
      await page.locator('.tag-row').waitFor({ state: 'detached' })
    },
    probes: {
      'add input text': ['.snippet-doc .input-pill .taginput', TEXT],
      count: ['.tag-pop .cap', TEXT],
      suggestion: ['.tag-pop .sugg', TEXT],
      'input keyline': ['.snippet-doc .input-pill', DIM, 'border']
    }
  },
  {
    name: 'snippet-status-bar',
    open: async (page) => {
      await showPanel(page, 'snippets')
      await page.locator('li.row', { hasText: 'Example — Claude review' }).first().click()
      await page.locator('.snippet-doc:visible .tt-trigger').hover()
      await page.locator('.tt-pop').waitFor()
    },
    close: async (page) => {
      await page.keyboard.press('Escape')
      await page.getByRole('button', { name: /^Close Example — Claude review/ }).click()
      await page.locator('.editor-status').waitFor({ state: 'detached' })
    },
    probes: {
      'status text': ['.snippet-doc .editor-status', TEXT],
      'zoom level': ['.snippet-doc .es-level', TEXT],
      'syntax picker': ['.snippet-doc .es-lang', TEXT],
      'line number': ['.snippet-doc .editor .line-numbers', TEXT],
      'popover hint': ['.tt-pop .tt-hint', TEXT],
      'built-in tag': ['.tt-pop .tt-tag', TEXT],
      'built-in value': ['.tt-pop .tt-value', TEXT],
      'fill-in chip': ['.tt-pop .tt-chip', TEXT]
    }
  },
  {
    name: 'editor-text',
    open: async (page) => {
      const dlg = await openSettingsPage(page, 'General', 'Appearance')
      await dlg.locator('.font-preview').scrollIntoViewIfNeeded()
    },
    close: async (page) => {
      await closeSettingsDialog(page)
    },
    probes: {
      hint: ['.settings-appearance .hint', TEXT],
      'zoom level': ['.zoom-level', TEXT],
      'reset button': ['.zoom-controls .btn:not(.btn-icon)', TEXT],
      preview: ['.font-preview', TEXT]
    }
  },
  {
    name: 'snippet-history',
    open: async (page) => {
      await showPanel(page, 'snippets')
      await page.locator('li.row', { hasText: 'Example — Claude review' }).first().click()
      const doc = page.locator('.snippet-doc:visible')
      const actions = page.locator('#toolbar-doc-actions')
      const history = actions.getByRole('button', { name: 'History', exact: true })
      if (!(await history.isEnabled())) {
        await doc.locator('.editor').click()
        await page.keyboard.press('ControlOrMeta+End')
        await page.keyboard.type(' ')
        await actions.getByRole('button', { name: 'Save', exact: true }).click()
      }
      await history.click()
      await page.locator('.hist-version').last().click()
      await page.locator('.hist-band .btn').first().waitFor()
    },
    close: async (page) => {
      await page.getByRole('button', { name: /^Close Example — Claude review/ }).click()
      await page.locator('.hist-panel').waitFor({ state: 'detached' })
    },
    probes: {
      'version label': ['.hist-version .hv-when', TEXT],
      'version time': ['.hist-version .hv-meta', TEXT],
      'selected version': ['.hist-version.on .hv-when', TEXT],
      'band text': ['.hist-band .hb-text', TEXT],
      'band meta': ['.hist-band .hb-meta', TEXT],
      'copy button': ['.hist-band .btn', TEXT],
      'lines added': ['.hist-band .hb-stats .add', TEXT],
      'lines removed': ['.hist-band .hb-stats .del', TEXT]
    }
  },
  {
    name: 'update-notice',
    open: async (page, { app }) => {
      await app.evaluate(({ BrowserWindow }) => {
        for (const win of BrowserWindow.getAllWindows())
          win.webContents.send('app:updated', '9.9.9')
      })
      await page.locator('.update-notice').waitFor()
    },
    close: async (page) => {
      await page.getByRole('button', { name: 'Dismiss the update notice' }).click()
      await page.locator('.update-notice').waitFor({ state: 'detached' })
    },
    probes: {
      message: ['.update-notice .un-text', TEXT],
      restart: ['.update-notice .btn', TEXT],
      icon: ['.update-notice .un-icon', DIM, 'text'],
      keyline: ['.update-notice', SEPARATOR, 'border']
    }
  },
  {
    name: 'conflict-list',
    // The row's three status inks are NEW roles (--mg-open / --mg-done /
    // --mg-blocked) and each is a WORD, so every one answers to the reading
    // floor rather than the 3:1 the --dg-* roles it derives from carry.
    open: (page, { userDataDir }) => openConflictList(page, userDataDir),
    // The whole merge, not just the dialog: closing the list marks it put away
    // for the rest of the walk, so a theme that left one open would find no
    // dialog on the next launch. Cancelling ends the walk and resets that.
    close: async (page) => {
      await page.getByTestId('conflicts-close').click()
      await page.getByTestId('conflicts-dialog').waitFor({ state: 'detached' })
      await page.getByRole('button', { name: 'Cancel' }).click()
      await page.locator('.merge-view').waitFor({ state: 'detached' })
    },
    probes: {
      'file name': ['.cf-row.open .cf-name', TEXT],
      // The directory gives way first, but it is still read: --text-hint, never
      // --text-dim, which falls to 2.96 on a hovered row.
      directory: ['.cf-row.open .cf-dir', TEXT],
      'still to answer': ['.cf-row.open .cf-state', TEXT],
      answered: ['.cf-row.done .cf-state', TEXT],
      'cannot be opened': ['.cf-row.blocked .cf-state', TEXT],
      'files and progress': ['.cf-tally', TEXT]
    }
  },
  {
    name: 'merge-view',
    // The chrome only. The bands and the intra-line tints inside the panes are
    // Monaco decorations built from --dg-add / --dg-del / --dg-chg alone, and
    // check-theme-depth already holds those three to a contrast floor AND a
    // pairwise deltaE floor on every theme — measuring an overlay div that
    // carries no text of its own would report a number nothing depends on.
    open: (page, { userDataDir }) => openMerge(page, userDataDir),
    close: async (page) => {
      await page.getByRole('button', { name: 'Cancel' }).click()
      await page.locator('.merge-view').waitFor({ state: 'detached' })
    },
    probes: {
      'pane label': ['.merge-pane.result .merge-head', TEXT],
      // The branch a side comes from: words a reader reads, so the reading floor
      // and not the hint one.
      'branch name': ['.merge-rev', TEXT],
      'conflicts left': ['.merge-count', TEXT],
      'file name': ['.merge-file', TEXT],
      "result pane's own head": ['.merge-pane.result .merge-hint', TEXT]
    }
  },
  {
    name: 'deps-diff',
    // Reached through PASTE mode, because a lockfile is recognised by its NAME
    // and paste lets a side be named. Three inks a table cannot settle: the two
    // versions are text at the reading floor (the raw --dg-* roles are 3:1
    // non-text and fell to 1.80 on nord), and the row's status keyline is the
    // only thing separating a bump from an addition.
    open: async (page) => {
      await page.getByRole('button', { name: 'Paste mode' }).click()
      const names = page.getByPlaceholder('Name this side')
      await names.first().fill('package-lock.json')
      await names.nth(1).fill('package-lock.json')
      await page.getByPlaceholder('Paste or type the original text').fill(LOCKFILE('3.4.21'))
      await page.getByPlaceholder('Paste or type the changed text').fill(LOCKFILE('3.5.13'))
      await page.getByRole('button', { name: 'Compare', exact: true }).click()
      await page.locator('.deps-row').first().waitFor()
    },
    close: clearComparison,
    probes: {
      'package name': ['.deps-name', TEXT],
      'old version': ['.deps-move .del', TEXT],
      'new version': ['.deps-move .add', TEXT],
      'asked-for tag': ['.deps-tag', DIM]
    }
  },
  {
    name: 'launcher-rows',
    window: 'launcher',
    // Summoned afresh: the launcher re-reads the theme only when it is shown.
    open: async (page, { app }) => {
      await summonAfresh(app)
      await page.locator('.ql-input').press('ArrowDown')
      await page.locator('.ql-res').first().waitFor()
      await page.keyboard.press('ArrowDown')
      await page.locator('.ql-foot-crumb').waitFor()
    },
    close: (page) => page.keyboard.press('ArrowUp'),
    probes: {
      'section label': ['.ql-label', TEXT],
      'row name': ['.ql-res:not(.sel) .ql-name', TEXT],
      'icon on its well': ['.ql-res .glyph-well', DIM],
      'tool count': ['.ql-res.section .ql-kind', TEXT],
      'name on the selected row': ['.ql-res.sel .ql-name', TEXT],
      'footer crumb': ['.ql-foot-crumb', TEXT],
      'footer label': ['.ql-foot-hint', TEXT],
      'footer key': ['.ql-foot .ql-kbd', TEXT],
      'fold chevron': ['.ql-res.section .ql-mark', DIM],
      'shelf toggle': ['.ql-shelf', DIM]
    }
  },
  {
    name: 'launcher-tools',
    window: 'launcher',
    open: async (page) => {
      await page.locator('.ql-input').fill('e')
      await page.locator('.ql-res .glyph-well[data-hue="encode"]').first().waitFor()
    },
    close: (page) => page.locator('.ql-input').fill(''),
    probes: {
      'encode glyph on its well': ['.ql-res .glyph-well[data-hue="encode"]', TEXT],
      'format glyph on its well': ['.ql-res .glyph-well[data-hue="format"]', TEXT],
      'generate glyph on its well': ['.ql-res .glyph-well[data-hue="generate"]', TEXT],
      'inspect glyph on its well': ['.ql-res .glyph-well[data-hue="inspect"]', TEXT],
      'secret or open-in-app mark': ['.ql-badge', DIM]
    }
  },
  {
    name: 'launcher-compose',
    window: 'launcher',
    // The launcher card is --bg-panel over a transparent window, a ground the
    // main window never presents. Its compose panel carries three inks the
    // theme table cannot settle on its own: the language pill, the syntax runs
    // in the body overlay, and the name ghost.
    open: async (page) => {
      await page.keyboard.press('ControlOrMeta+n')
      await page.locator('.ql-compose').waitFor()
      await page.locator('.ql-compose-name').fill('Exam')
      await page.locator('.ql-compose-text').fill('SELECT id FROM orders;')
      await page.locator('.ql-compose-hl .syn-keyword').first().waitFor()
      // Backing out of the draft asks before it drops it.
      await page.locator('.ql-compose-back').click()
      await page.locator('.ql-compose-ask').waitFor()
    },
    // A dirty draft survives Escape and would greet the next launcher surface.
    close: async (page) => {
      await page.locator('.ql-compose-name').fill('')
      await page.locator('.ql-compose-text').fill('')
      await page.keyboard.press('Escape')
    },
    probes: {
      'compose name': ['.ql-compose-name', TEXT],
      'discard question': ['.ql-compose-ask', TEXT],
      'Discard label': ['.ql-compose-discard', TEXT],
      'language pill label': ['.ql-compose-lang', TEXT],
      'body keyword': ['.ql-compose-hl .syn-keyword', TEXT],
      'name ghost': ['.name-ghost', DIM]
    }
  },
  {
    name: 'launcher-draft',
    window: 'launcher',
    // A draft that outlives a summons comes back marked.
    open: async (page, { app }) => {
      await page.keyboard.press('ControlOrMeta+n')
      await page.locator('.ql-compose-text').fill('kept for later')
      await summonAfresh(app)
      await page.locator('.ql-compose-draft').waitFor()
    },
    close: async (page) => {
      await page.locator('.ql-compose-text').fill('')
      await page.keyboard.press('Escape')
    },
    probes: {
      'Draft chip': ['.ql-compose-draft', TEXT]
    }
  },
  {
    name: 'tab-rename',
    // Renaming lays a field over the tab's label, reaching over its neighbours.
    open: async (page) => {
      await page
        .locator('.diff-tabs')
        .getByRole('button', { name: 'New comparison', exact: true })
        .click()
      await page.locator('.diff-tabs .tab.active .tab-open').dblclick()
      await page.locator('.diff-tabs .tab-rename').waitFor()
    },
    close: async (page) => {
      await page.keyboard.press('Escape')
      await page.locator('.diff-tabs .tab.active .tab-close').click()
    },
    probes: {
      'rename text': ['.diff-tabs .tab-rename', TEXT]
    }
  },
  {
    name: 'snippet-name-ghost',
    // The inline name completion. Its ink is the one thing a computed-contrast
    // table cannot settle: the ghost has to read as clearly SECONDARY to the
    // typed text while staying legible, and that is a live-DOM judgement.
    open: async (page) => {
      await showPanel(page, 'snippets')
      await page.locator('[data-tour="snippet-new"]').click()
      const editor = page.getByRole('region', { name: 'New snippet' })
      await editor.getByPlaceholder('Snippet name…').fill('Exam')
      await editor.locator('.name-ghost').waitFor()
    },
    close: closeSnippetTab,
    probes: {
      'typed name': ['.ghost-field input', TEXT],
      // Hint ink, so the 3:1 floor --text-dim already carries elsewhere.
      'name ghost': ['.name-ghost', DIM]
    }
  },
  {
    name: 'snippet-head-row',
    // A tag's dot is oklch(), which this parser cannot read; check:themes holds it.
    open: async (page) => {
      await showPanel(page, 'snippets')
      await page.locator('[data-tour="snippet-new"]').click()
      const doc = page.getByRole('region', { name: 'New snippet' })
      await doc.getByPlaceholder('Snippet name…').fill('Standup {{today}}')
      const input = doc.getByRole('textbox', { name: 'Add tag' })
      for (const tag of ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot']) {
        await input.fill(`${tag}-sweep-tag`)
        await input.press('Enter')
      }
      await doc.locator('.more-chip').click()
      await page.locator('.tag-more-pop').waitFor()
    },
    close: async (page) => {
      await page.keyboard.press('Escape')
      await closeSnippetTab(page)
    },
    probes: {
      'saves-as hint': ['.name-templates .preview', DIM],
      'tag word': ['.tag-row > .etag', TEXT],
      '+N label': ['.more-chip', TEXT]
    }
  },
  {
    name: 'rendered-editor',
    // The rendered view with a caret in it. caret-color is pinned to --text, so
    // the root's text ratio IS the caret's. The task box is the one pair no
    // computed check can settle (accent-color hands the tick to the UA).
    open: async (page) => {
      await showPanel(page, 'snippets')
      await page.locator('[data-tour="snippet-new"]').click()
      const editor = page.getByRole('region', { name: 'New snippet' })
      await editor.getByPlaceholder('Snippet name…').fill('Rendered')
      await editor
        .locator('.editor-status')
        .getByRole('combobox', { name: 'Syntax' })
        .selectOption('markdown')
      await editor.locator('.editor').click()
      // Both box states: accent-color only paints once a box is TICKED.
      await page.keyboard.type(
        '# Heading\n\nBody with **bold**.\n\n- [x] done\n- [ ] a task\n\n> quoted'
      )
      await page.getByRole('button', { name: 'Rendered', exact: true }).click()
      await page.locator('.rendered-editor').waitFor()
    },
    close: closeSnippetTab,
    probes: {
      // The editing surface's own ink, and so the caret's.
      'editable body': ['.rendered-editor', TEXT],
      heading: ['.rendered-editor .ji-h', TEXT],
      // Quote ink gives way deliberately, so it answers to the 3:1 floor.
      quoted: ['.rendered-editor .ji-quote', DIM],
      'task label': ['.rendered-editor .ji-task', TEXT],
      'view switch (on)': ['.es-view .es-btn.on', TEXT],
      'view switch (off)': ['.es-view .es-btn:not(.on)', TEXT]
    }
  },
  {
    name: 'sidebar-home',
    open: async (page) => {
      await showPanel(page, 'tools')
      const cell = page.locator('.tt-cell').first()
      await cell.hover()
      await cell.locator('.tt-pin').click()
      await showPanel(page, 'home')
      await page.locator('.home-row').first().waitFor()
      await page.locator('.home-item:not(.home-pin)').first().hover()
    },
    close: async (page) => {
      await showPanel(page, 'tools')
      await page.locator('.tt-pin.on').first().click()
      await showPanel(page, 'home')
    },
    probes: {
      'segment glyph': ['.sidebar-nav .seg-opt:not(.on)', DIM],
      'segment glyph, open': ['.sidebar-nav .seg-opt.on', DIM],
      'edge handle glyph': ['.sidebar-handle', DIM],
      'day label': ['.home-day', TEXT],
      'recent name': ['.home-row .row-2-name', TEXT],
      'recent meta': ['.home-row .row-2-meta', TEXT],
      'glyph on its well': ['.home-row .glyph-well', TEXT],
      'pinned tool name': ['.home-pin .tile .row-2-name', TEXT],
      'delete, shown': ['.home-item:hover .home-delete', DIM]
    }
  },
  {
    name: 'presentation-exit',
    open: async (page) => {
      await showPanel(page, 'snippets')
      await page.locator('li.row', { hasText: 'Example — Claude review' }).first().click()
      await page.getByTestId('toolbar-present').click()
      await page.locator('.present-exit').waitFor()
    },
    close: async (page) => {
      await page.keyboard.press('Escape')
      await page.locator('.present-exit').waitFor({ state: 'detached' })
      await page.getByRole('button', { name: /^Close Example — Claude review/ }).click()
    },
    probes: {
      'exit label at rest': ['.present-exit', TEXT]
    }
  },
  {
    name: 'diffs-switch',
    open: async (page) => {
      await showPanel(page, 'diffs')
      await page.locator('.whose-opt.on').waitFor()
    },
    close: async () => {},
    probes: {
      'chosen label': ['.whose-opt.on', TEXT],
      'other label': ['.whose-opt:not(.on)', TEXT],
      'chosen underline': ['.whose-opt.on', DIM, 'shadow'],
      'count on the chosen': ['.whose-opt.on .count-chip', TEXT],
      'count on the other': ['.whose-opt:not(.on) .count-chip', TEXT],
      'toggle wash, hovered': ['.whose-opt:not(.on)', HOVER_STEP, 'step', 'hover'],
      'toggle label, hovered': ['.whose-opt:not(.on)', TEXT, 'text', 'hover']
    }
  },
  {
    name: 'sidebar-tools',
    open: async (page) => {
      await showPanel(page, 'tools')
      const cell = page.locator('.tt-cell').first()
      await cell.hover()
      await cell.locator('.tt-pin').click()
      await page.locator('.tt-cell').nth(2).hover()
    },
    close: async (page) => {
      await page.locator('.tt-pin.on').first().click()
      await showPanel(page, 'home')
    },
    probes: {
      'tool name': ['.tt-tile .tt-name', TEXT],
      'group label': ['.tt-head', TEXT],
      'glyph on its well': ['.tt-tile .glyph-well', TEXT],
      'star, pinned': ['.tt-pin.on', DIM],
      'tile face, hovered': ['.tt-tile', HOVER_STEP, 'step', 'hover'],
      'tool name, hovered': ['.tt-tile', TEXT, 'text', 'hover'],
      'Pinned group star': ['.tt-star', DIM]
    }
  },
  {
    name: 'snippet-more',
    open: async (page) => {
      await showPanel(page, 'snippets')
      await page.locator('li.row', { hasText: 'Example — Claude review' }).first().click()
      await page
        .locator('#toolbar-doc-actions')
        .getByRole('button', { name: 'More snippet actions' })
        .click()
      await page.locator('.ctx').waitFor()
    },
    close: async (page) => {
      await page.keyboard.press('Escape')
      await page.getByRole('button', { name: /^Close Example — Claude review/ }).click()
    },
    probes: {
      'menu item': ['.ctx .ctx-item:not(:disabled)', TEXT],
      'menu item, disabled': ['.ctx .ctx-item:disabled', DIM],
      'shortcut hint': ['.ctx .ctx-keys', TEXT],
      'menu keyline': ['.ctx', SEPARATOR, 'border']
    }
  },
  {
    name: 'diff-row-more',
    open: async (page) => {
      await page.locator('.diff-tabs .add').click()
      await page.getByRole('button', { name: 'Paste mode' }).click()
      await page.getByPlaceholder('Paste or type the original text').fill('before')
      await page.getByPlaceholder('Paste or type the changed text').fill('after')
      await page.getByRole('button', { name: 'Compare', exact: true }).click()
      await page.getByRole('button', { name: 'Save', exact: true }).click()
      const save = page.getByRole('dialog', { name: 'Save diff' })
      await save.getByLabel('Name', { exact: true }).fill('Sweep more menu')
      await save.getByRole('button', { name: 'Save', exact: true }).click()
      await showPanel(page, 'diffs')
      const row = page.locator('li.diff', { hasText: 'Sweep more menu' })
      await row.hover()
      await row.getByRole('button', { name: 'More actions' }).click()
      await page.locator('.ctx').waitFor()
    },
    close: async (page) => {
      await page.keyboard.press('Escape')
      const row = page.locator('li.diff', { hasText: 'Sweep more menu' })
      await row.hover()
      await row.getByRole('button', { name: 'Delete now' }).click()
      const ask = page.getByRole('dialog').filter({ hasText: 'Sweep more menu' })
      await ask.getByRole('button', { name: /^Delete/ }).click()
      await row.waitFor({ state: 'detached' })
      await clearComparison(page)
    },
    probes: {
      'menu item': ['.ctx .ctx-item', TEXT],
      'menu keyline': ['.ctx', SEPARATOR, 'border']
    }
  },
  {
    name: 'start-surface',
    open: async (page) => {
      const plus = page.locator('.diff-tabs .add')
      if ((await plus.getAttribute('aria-pressed')) !== 'true') await plus.click()
      await page.locator('.start-link').first().waitFor()
    },
    close: async () => {},
    probes: {
      heading: ['.start-head h2', TEXT],
      subtitle: ['.start-head .meta', TEXT],
      link: ['.start-link', TEXT],
      'link face, hovered': ['.start-link', HOVER_STEP, 'step', 'hover'],
      'link, hovered': ['.start-link', TEXT, 'text', 'hover']
    }
  },
  {
    name: 'snippet-tab',
    open: async (page) => {
      await showPanel(page, 'snippets')
      await page.locator('.snippets-section .row .entry').first().click()
      await page.locator('.snippet-doc:visible').waitFor()
    },
    close: async (page) => {
      await page.locator('.diff-tabs .tab.active .tab-close').click()
      await showPanel(page, 'home')
    },
    probes: {
      'tab name': ['.diff-tabs .tab.active .name', TEXT],
      'tab kind glyph': ['.diff-tabs .tab.active .kind', DIM],
      'new-tab +': ['.diff-tabs .add', TEXT],
      'new-tab keyline': ['.diff-tabs .add', DIM, 'border'],
      'snippet name': ['.snippet-doc .doc-name input', TEXT]
    }
  },
  {
    name: 'keys-panel',
    open: async (page) => {
      await showPanel(page, 'keys')
      await page.locator('.keys-panel .key-card').waitFor()
    },
    close: (page) => showPanel(page, 'home'),
    probes: {
      'key title': ['.keys-panel .key-title', TEXT],
      fingerprint: ['.keys-panel .key-fp', TEXT],
      heading: ['.keys-panel h3', TEXT],
      'guide step': ['.keys-panel .steps li', TEXT],
      'step number': ['.keys-panel .num', TEXT]
    }
  },
  {
    name: 'claude-settings',
    open: async (page) => {
      const dlg = await openClaudePane(page)
      const master = dlg.getByLabel('Enable Claude MCP connection')
      if (await master.isChecked()) await master.uncheck()
      await master.check()
      await dlg.getByRole('alertdialog').waitFor()
    },
    close: async (page) => {
      await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click()
      await closeSettingsDialog(page)
    },
    probes: {
      intro: ['.claude-settings .dialog-note', TEXT],
      'checkbox label': ['.claude-settings .setting-toggle span', TEXT],
      'warning title': ['.claude-warning-title', TEXT],
      'warning text': ['.claude-warning li', TEXT]
    }
  },
  {
    name: 'claude-connect',
    open: async (page) => {
      const dlg = await openClaudePane(page)
      const master = dlg.getByLabel('Enable Claude MCP connection')
      if (!(await master.isChecked())) {
        await master.check()
        await dlg
          .getByRole('alertdialog')
          .getByRole('button', { name: 'Enable', exact: true })
          .click()
      }
      await dlg.locator('.app-row').first().waitFor()
    },
    close: async (page) => {
      await page.getByLabel('Enable Claude MCP connection').uncheck()
      await closeSettingsDialog(page)
    },
    probes: {
      'app name': ['.app-row .app-name', TEXT],
      'app status': ['.app-row .app-status', TEXT],
      'manual heading': ['.setup-manual', TEXT],
      command: ['.setup-block code', TEXT]
    }
  },
  {
    // #121: Snippets as sections by tag, and the # scope beside the search.
    name: 'tag-tree',
    open: async (page) => {
      await showPanel(page, 'snippets')
      // A header shows its count and chevron only while collapsed (#276).
      await page.locator('.ts-head[aria-expanded="true"]').last().click()
      await page.locator('.ts-head[aria-expanded="false"]').first().waitFor()
      await page.mouse.move(0, 0)
    },
    close: async (page) => {
      await page.locator('.ts-head[aria-expanded="false"]').first().click()
    },
    probes: {
      'section label': ['.ts-head .ts-label', TEXT],
      'section count': ['.ts-head[aria-expanded="false"] .ts-count', TEXT],
      'section chevron': ['.ts-head[aria-expanded="false"] .ts-chev', DIM],
      'section, hovered': ['.ts-head', HOVER_STEP, 'step', 'hover'],
      'section label, hovered': ['.ts-head', TEXT, 'text', 'hover'],
      'section count, hovered': [
        '.ts-head[aria-expanded="false"] .ts-count',
        TEXT,
        'text',
        'hover'
      ],
      '# button': ['.hash-btn', DIM]
    }
  },
  {
    name: 'library-row',
    open: async (page) => {
      await showPanel(page, 'snippets')
      await page.locator('.snippets-section .row .row-kind').first().waitFor()
    },
    close: async () => {},
    probes: {
      'icon on its well': ['.snippets-section .row .glyph-well', DIM],
      'kind word': ['.snippets-section .row .row-kind', TEXT],
      'tag word': ['.snippets-section .row .tag-word', TEXT],
      'row name': ['.snippets-section .row .nm', TEXT]
    }
  },
  {
    // #121: the From Claude group atop Snippets, a proposal opened under its bar.
    name: 'claude-proposals',
    open: async (page, { userDataDir }) => {
      await seedClaudeInbox(page, userDataDir)
      await showPanel(page, 'snippets')
      await page.locator('.proposals .pg-entry').first().click()
      await page.getByRole('region', { name: 'Proposed by Claude' }).waitFor()
    },
    close: async (page) => {
      await page.locator('.diff-tabs .tab.active .tab-close').click()
    },
    probes: {
      'group title': ['.pg-head .pg-title', TEXT],
      'group count': ['.pg-head .count-chip', TEXT],
      'proposal name': ['.pg-row .row-2-name', TEXT],
      'proposal keyline': ['.pg-row', DIM, 'outline'],
      'glyph on its well': ['.pg-row .glyph-well', TEXT],
      'segment count': ['.seg-badge', TEXT],
      'bar title': ['.pb-title', TEXT],
      'bar note': ['.pb-note', TEXT]
    }
  },
  {
    // #287: Discard all sits on the header's tinted face, not on the panel.
    name: 'proposals-header',
    open: fakeProposals,
    close: restoreProposals,
    probes: {
      'group count': ['.pg-head .count-chip', TEXT],
      'Discard all label': ['.pg-head .btn-ghost', TEXT],
      'Select label': ['.pg-head .btn:not(.btn-ghost)', TEXT],
      'Discard all label, hovered': ['.pg-head .btn-ghost', TEXT, 'text', 'hover']
    }
  },
  {
    name: 'proposals-discard-all',
    open: async (page) => {
      await fakeProposals(page)
      await page.locator('.proposals .pg-head .btn-ghost').click()
      await page.getByRole('dialog', { name: 'Discard all proposals?' }).waitFor()
    },
    close: async (page) => {
      const dialog = page.getByRole('dialog', { name: 'Discard all proposals?' })
      await dialog.getByRole('button', { name: 'Cancel', exact: true }).click()
      await dialog.waitFor({ state: 'detached' })
      await restoreProposals(page)
    },
    probes: {
      'dialog note': ['.dialog .dialog-note', TEXT],
      'cancel label': ['.dialog .dialog-actions .btn-ghost', TEXT],
      'confirm label': ['.dialog .dialog-actions .btn-primary', TEXT]
    }
  },
  {
    name: 'status-band',
    // The startup diff is gone by now: deps-diff runs first and its close is a
    // Clear. Reload rather than assume — assuming is what left this surface
    // timing out on every run since deps-diff was added.
    open: async (page) => {
      if (!(await page.locator('.status-band').count())) await loadStructureDiff(page)
      await page.locator('.status-band').waitFor()
    },
    close: async () => {},
    probes: {
      // These carry the numbers a reader reads, so they take the reading floor —
      // which is what caught --dg-chg at 2.73 on light when they did not.
      'count, added': ['.status-band .add', TEXT],
      'count, changed': ['.status-band .chg', TEXT],
      'count, removed': ['.status-band .del', TEXT],
      'band label': ['.status-band', TEXT]
    }
  },
  {
    name: 'pane-labels',
    open: async (page) => {
      if (!(await page.locator('.pane-label').count())) await loadStructureDiff(page)
      await page.locator('.pane-label').first().waitFor()
    },
    close: async () => {},
    probes: {
      label: ['.pane-label', TEXT],
      'label face, hovered': ['.pane-label', HOVER_STEP, 'step', 'hover'],
      'label, hovered': ['.pane-label', TEXT, 'text', 'hover']
    }
  },
  {
    name: 'toolbar-actions',
    // Already on screen, and labelled: the row only drops to glyphs when it runs
    // out of room, which at this window size it does not.
    open: (page) => page.locator('.toolbar .group.actions .btn').first().waitFor(),
    close: async () => {},
    probes: {
      // A plain .btn is its label, so the label carries the affordance at rest.
      'action, resting': ['.toolbar .group.actions .btn:not(:disabled)', TEXT],
      // The repo already holds this exact pair — --text-on-accent over --accent —
      // to 3.0 (check-theme-depth's `onAccent/accent`), so that contract is what
      // this probe enforces rather than a stricter one invented here. It sits
      // below the 4.5 reading floor on dark, solar and meridian; that is a
      // pre-existing app-wide decision about every primary button, not something
      // this surface introduced, and reopening it is its own spec.
      'action, primary': ['.toolbar .group.actions .btn-primary', 3.0],
      'action, disabled': ['.toolbar .group.actions .btn:disabled', DIM],
      // The View trigger sits in the same band and must read as the same control.
      'view trigger': ['.toolbar .anchor .btn', TEXT]
    }
  },
  {
    name: 'toolbar-snippet-actions',
    open: async (page) => {
      await showPanel(page, 'snippets')
      await page.locator('li.row', { hasText: 'Example — Claude review' }).first().click()
      await page.locator('#toolbar-doc-actions .btn-primary').waitFor()
    },
    close: async (page) => {
      await page.getByRole('button', { name: /^Close Example — Claude review/ }).click()
      await page.locator('#toolbar-doc-actions .btn').first().waitFor({ state: 'detached' })
    },
    probes: {
      'action, resting': ['#toolbar-doc-actions .btn:not(:disabled):not(.btn-primary)', TEXT],
      'save, nothing to save': ['#toolbar-doc-actions .btn-primary:disabled', DIM]
    }
  },
  {
    name: 'view-menu',
    // The panel this spec added: a surface that has to LIFT off the toolbar on
    // all 14, on a shadow that does not exist on seven of them.
    open: async (page) => {
      await page
        .locator('.toolbar')
        .getByRole('button', { name: /^View\b/ })
        .click()
      await page.locator('.popover').waitFor()
    },
    close: (page) => page.keyboard.press('Escape'),
    probes: {
      // --shadow-rgb is `0 0 0` on every dark theme, so on beacon, matrix and
      // neon this keyline is the ONLY thing separating the panel from the bar.
      'panel keyline': ['.popover', SEPARATOR],
      'row label': ['.popover-row:not(.off) .popover-line', TEXT],
      // The reason is read as a sentence, so it takes the reading floor — which
      // is why it is --text-hint and not --text-dim.
      'row reason': ['.popover-row .popover-why', TEXT],
      // Unavailable is a state, not text to read: --text-dim at the mark floor.
      'row, unavailable': ['.popover-row.off .popover-line', DIM],
      'trigger, open': ['.toolbar .anchor .btn.active', TEXT]
    }
  },
  {
    name: 'new-row',
    // The row a create just made. Its rail is a ::after, which querySelector
    // cannot reach, so the badge's keyline stands in for it: both are solid
    // --accent on --bg-panel, so one measurement holds the other's floor.
    // Waits past the 4s wash so what is measured is the state that STAYS, not a
    // frame of an animation.
    open: async (page) => {
      await showPanel(page, 'snippets')
      await page.locator('[data-tour="snippet-new"]').click()
      const editor = page.getByRole('region', { name: 'New snippet' })
      await editor.getByPlaceholder('Snippet name…').fill('Theme sweep row')
      await editor.locator('.editor').click()
      await page.keyboard.type('sweep')
      await page
        .locator('#toolbar-doc-actions')
        .getByRole('button', { name: 'Save', exact: true })
        .click()
      await page.locator('.row.is-new .new-badge').waitFor()
      await page.waitForTimeout(4200)
    },
    // Delete, not retire: a leftover row shifts every later surface.
    close: async (page) => {
      await page.locator('.diff-tabs .tab.active .tab-close').click()
      const row = page.locator('.row.is-new')
      await row.hover()
      await row.getByRole('button', { name: 'Delete' }).click()
      const dialog = page.getByRole('dialog', { name: 'Delete snippet?' })
      await dialog.getByRole('button', { name: 'Delete', exact: true }).click()
      await page.locator('.row.is-new').waitFor({ state: 'detached' })
    },
    probes: {
      // The word is what identifies the row on dim and matrix, where --accent
      // and --favorite are 0.044 apart in OKLab — so it takes the reading floor.
      'badge label': ['.row.is-new .new-badge', TEXT],
      // The name must stay readable while the row wears the marker.
      'row name': ['.row.is-new .nm', TEXT]
    }
  },
  {
    name: 'settings-email',
    open: async (page) => {
      const dlg = await openSettingsPage(page, 'Integrations', 'Email')
      await dlg.locator('.email-settings').waitFor()
    },
    close: closeSettingsDialog,
    probes: {
      // The app-wide micro-label idiom (TagChipsField.css does the same).
      'field label': ['.email-settings .field-label', DIM],
      'subject input': ['.email-settings input', TEXT],
      'advisory strip': ['.email-settings .hint', TEXT]
    }
  },
  {
    name: 'settings-nav',
    open: async (page) => {
      await openSettingsPage(page, 'Integrations', 'Claude')
      await page.locator('.settings-nav .nav-child.active').waitFor()
    },
    close: closeSettingsDialog,
    probes: {
      'group label': ['.settings-nav .nav-group-row', TEXT],
      chevron: ['.settings-nav .nav-group-row .nav-chevron', DIM],
      'page label': ['.settings-nav .nav-child:not(.active)', TEXT],
      'active page label': ['.settings-nav .nav-child.active', TEXT],
      'page face, hovered': ['.settings-nav .nav-child:not(.active)', HOVER_STEP, 'step', 'hover'],
      'page label, hovered': ['.settings-nav .nav-child:not(.active)', TEXT, 'text', 'hover']
    }
  },
  {
    name: 'settings-appearance',
    // The theme picker. Its numbers were a table in a proposal; this is what
    // re-measures them. The tile label is --text on --bg-raised, the group
    // subhead --text-dim, and the selected ring --accent — solar is the
    // weakest of the fourteen at 3.52, which is why selection also thickens
    // the label rather than trusting colour alone.
    open: async (page) => {
      await openSettingsPage(page, 'General', 'Appearance')
      await page.locator('.theme-tile.active').waitFor()
    },
    close: closeSettingsDialog,
    probes: {
      'tile label': ['.theme-tile .tile-name', TEXT],
      'group subhead': ['.group-label', DIM],
      'selected tile ring': ['.theme-tile.active', DIM, 'border'],
      // The claim the redesign rests on: a RESTING cell has an edge. Nothing
      // measured it, and on 12 of the 14 it did not.
      'resting tile edge': ['.theme-tile:not(.active)', DIM, 'border']
    }
  },
  {
    name: 'sidebar-affordances',
    // The section header's "+" and the empty-section CTA. The "+" inherited
    // .btn-icon's flat ROW treatment and scored 2.82 on sepia against the
    // header band — an e2e runs in ONE theme, so `not.toBe(rowInk)` could never
    // have caught it. This is where that number gets checked on all 14.
    open: async (page) => {
      await showPanel(page, 'diffs')
      await page.locator('.actions-slot .btn-icon').first().waitFor()
      await page.locator('.empty-cta .btn-primary').first().waitFor()
    },
    close: async () => {},
    probes: {
      'section add button': ['.actions-slot .btn-icon', DIM],
      // 3, not 4.5: this is `.btn-primary`'s label on `--accent`, which
      // check-theme-depth already holds app-wide at 3 (`onAccent/accent`).
      // Measured here it is 3.58 (solar) / 3.75 (dark) / 4.18 (meridian) — an
      // app-wide property of the primary button, not of this CTA.
      'empty-section CTA label': ['.empty-cta .btn-primary', DIM],
      'empty-section prompt': ['.empty-cta p', DIM]
    }
  },
  {
    name: 'snippet-colour',
    // Composed, not tokenised: the picked ink is re-lightened, then tinted into the row and its well.
    open: async (page) => {
      await showPanel(page, 'snippets')
      const row = page.locator('.snippets-section .row').first()
      await row.waitFor()
      await row.click({ button: 'right' })
      await page.locator('.rcm').waitFor()
      // Teal: the darkest of the six once re-lightened on a light ground, so the
      // wash it makes is the worst case the name has to stay readable on.
      await page.locator('.rcm [data-color="teal"]').click()
      await page.locator('.rcm').waitFor({ state: 'detached' })
      await page.locator('.row[data-color]').first().waitFor()
      // Reopened, so the menu's own inks are on screen to measure with it.
      await row.click({ button: 'right' })
      await page.locator('.rcm').waitFor()
      await page.locator('.rcm [data-color="rose"]').hover()
    },
    // Put the library back the way the rest of the walk expects it.
    close: async (page) => {
      await page.locator('.rcm [data-color="none"]').click()
      await page.locator('.rcm').waitFor({ state: 'detached' })
    },
    probes: {
      'name on a coloured row': ['.row[data-color] .nm', TEXT],
      'kind on a coloured row': ['.row[data-color] .row-kind', TEXT],
      'icon on a coloured well': ['.row[data-color] .glyph-well', DIM],
      'menu label': ['.rcm-hd', DIM],
      // The card the popover floats on, and the keyline that separates it from
      // whatever it covers.
      'menu keyline': ['.rcm', SEPARATOR, 'border'],
      // The cursor's mark: an accent keyline is the only thing saying which
      // target a keypress would take.
      'cursor keyline': ['.rcm-sw.hot', DIM, 'border'],
      'secret item': ['.rcm .ctx-item', TEXT]
    }
  },
  {
    name: 'waiting-for-second',
    // Synthesized DragEvents, not a mouse path: Chromium will not begin a
    // native HTML5 drag from injected pointer input.
    open: async (page) => {
      // The pane may already hold a comparison (a persisted session, or a
      // previous surface): dropping into a full one gives a diff, not a wait.
      await clearComparison(page)
      await showPanel(page, 'snippets')
      await page.locator('.snippets-section .row[draggable="true"]').first().waitFor()
      /* global DataTransfer, DragEvent -- this body runs in the renderer */
      await page.evaluate(() => {
        const row = document.querySelector('.snippets-section .row[draggable="true"]')
        const dt = new DataTransfer()
        row.dispatchEvent(new DragEvent('dragstart', { dataTransfer: dt, bubbles: true }))
        const start = document.querySelector('.start-surface')
        start.dispatchEvent(new DragEvent('dragenter', { dataTransfer: dt, bubbles: true }))
        start.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true }))
      })
      await page.locator('.waiting').waitFor()
    },
    // The sweep leaves ONE structure diff loaded for every later surface to
    // read; this is the only surface that has to disturb it, so it puts it back.
    close: async (page) => {
      await clearComparison(page)
      await loadStructureDiff(page)
    },
    probes: {
      'waiting slot label': ['.wait-slot.open .wait-label', TEXT],
      'waiting title': ['.wait-slot.open .wait-title', TEXT],
      'Choose file label': ['.wait-actions .choose-file', TEXT],
      'Compare with text label': ['.wait-actions .compare-text', TEXT],
      'waiting action, hovered': ['.wait-actions .compare-text', HOVER_STEP, 'step', 'hover'],
      'waiting action label, hovered': ['.wait-actions .compare-text', TEXT, 'text', 'hover'],
      'loaded side label': ['.pane-label', TEXT]
    }
  },
  {
    name: 'tool-dialog',
    // The description line is the one sentence a first-time user gets before
    // the input box. It is a read sentence, so it takes the reading floor —
    // --text-hint on the dialog panel, the pair the tokens alone cannot prove.
    open: async (page) => {
      await page.locator('.menubar').getByRole('button', { name: 'Tools', exact: true }).click()
      await page.locator('.menubar .dropdown > .submenu', { hasText: 'Format' }).hover()
      // Scoped to the flyout: the loaded diff can also say "JSON".
      await page.locator('.dropdown .flyout').getByText('JSON', { exact: true }).click()
      await page.locator('.tt-desc').waitFor()
      await page.getByRole('dialog', { name: 'JSON' }).getByRole('textbox').first().fill('{"a":1}')
    },
    close: (page) => page.keyboard.press('Escape'),
    probes: {
      'tool description': ['.tt-desc', TEXT],
      'segment wash, hovered': ['.dialog .seg-opt:not(.on)', HOVER_STEP, 'step', 'hover'],
      'segment label, hovered': ['.dialog .seg-opt:not(.on)', TEXT, 'text', 'hover'],
      'input key': ['.tjs-in-field .syn-property', TEXT],
      'output key': ['.tjs-text .syn-property', TEXT],
      'output number': ['.tjs-text .syn-number', TEXT]
    }
  },
  {
    name: 'crypt-switch',
    open: async (page) => {
      await page.evaluate(() => {
        const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
        pinia._s.get('ui').showCryptDialog = true
      })
      const dialog = page.getByRole('dialog', { name: 'Encrypt / decrypt text' })
      await dialog.getByLabel('Input').fill('attack at dawn')
    },
    close: async (page) => {
      const dialog = page.getByRole('dialog', { name: 'Encrypt / decrypt text' })
      await dialog.getByLabel('Input').fill('')
      await page.keyboard.press('Escape')
      await dialog.waitFor({ state: 'detached' })
    },
    probes: {
      'picked mode': ['.dialog .seg-opt.on', TEXT],
      'other mode': ['.dialog .seg-opt:not(.on)', TEXT],
      'mode wash, hovered': ['.dialog .seg-opt:not(.on)', HOVER_STEP, 'step', 'hover'],
      'mode label, hovered': ['.dialog .seg-opt:not(.on)', TEXT, 'text', 'hover'],
      'run label': ['.dialog-body .dialog-actions .btn-primary', TEXT]
    }
  },
  {
    name: 'dialog-button-row',
    open: async (page) => {
      await page.evaluate(() => {
        const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
        pinia._s.get('configBackup').open('backup')
      })
      const dialog = page.getByRole('dialog', { name: 'Back up configuration' })
      await dialog.getByLabel('Passphrase').fill('correct horse battery')
    },
    close: async (page) => {
      const dialog = page.getByRole('dialog', { name: 'Back up configuration' })
      await dialog.getByRole('button', { name: 'Cancel' }).click()
      await dialog.waitFor({ state: 'detached' })
    },
    probes: {
      'cancel label': ['.dialog-actions .btn-ghost', TEXT],
      'cancel label, hovered': ['.dialog-actions .btn-ghost', TEXT, 'text', 'hover'],
      'primary label': ['.dialog-actions .btn-primary', TEXT]
    }
  },
  {
    name: 'open-with-prompt',
    open: async (page, { userDataDir }) => {
      const files = openedFixtures()
      await openWithFile(userDataDir, files.first)
      await page.bringToFront()
      await page.locator('.es-opened').waitFor({ timeout: 20000 })
      await openWithFile(userDataDir, files.second)
      await page.getByRole('dialog', { name: /^Compare with/ }).waitFor({ timeout: 20000 })
    },
    close: async (page) => {
      await page.keyboard.press('Escape')
      await page.getByRole('dialog', { name: /^Compare with/ }).waitFor({ state: 'detached' })
      await closeOpenedTabs(page)
    },
    probes: {
      'opened-from line': ['.es-opened', TEXT],
      'prompt sentence': ['.dialog-note', TEXT],
      'side label': ['.owp-label', TEXT],
      'side name': ['.owp-name', TEXT],
      'side keyline': ['.owp-side', SEPARATOR, 'border']
    }
  },
  {
    name: 'start-sample-chips',
    open: showTourOffer,
    close: async (page) => {
      await page.locator('.sample-offer').getByRole('button', { name: 'Skip' }).click()
      await page.locator('.sample-offer').waitFor({ state: 'detached' })
    },
    probes: {
      'step label': ['.sample-offer .so-label', TEXT],
      'offer title': ['.sample-offer .so-title', TEXT],
      'chip name': ['.sample-offer .so-chip', TEXT],
      'chip glyph': ['.sample-offer .so-chip svg', DIM],
      'chip keyline': ['.sample-offer .so-chip', SEPARATOR, 'border'],
      'load link': ['.sample-offer .link-btn', TEXT],
      'load link, hovered': ['.sample-offer .link-btn', TEXT, 'text', 'hover']
    }
  },
  {
    name: 'coach-mark',
    open: showSaveStep,
    close: leaveTour,
    probes: {
      'step label': ['.coach-mark .cm-label', TEXT],
      title: ['.coach-mark .cm-title', TEXT],
      body: ['.coach-mark .cm-body', TEXT],
      'key chip': ['.coach-mark .ql-kbd', TEXT],
      skip: ['.coach-mark .btn-ghost', TEXT],
      keyline: ['.coach-mark', DIM, 'border']
    }
  },
  {
    name: 'target-ring',
    open: showSaveStep,
    close: leaveTour,
    probes: {
      ring: ['.target-ring', DIM, 'border'],
      halo: ['.target-ring', 1, 'shadow']
    }
  },
  {
    name: 'tours-page',
    open: showToursPage,
    close: async (page) => {
      await closeSettingsDialog(page)
    },
    probes: {
      heading: ['.tours-settings h4', TEXT],
      intro: ['.tours-settings .ts-intro', TEXT],
      'tour name': ['.tour-row .tr-name', TEXT],
      'tour line': ['.tour-row .tr-summary', TEXT],
      'glyph on its well': ['.tour-row .glyph-well', TEXT],
      done: ['.tour-row .tr-state', TEXT],
      'new badge': ['.tour-row .new-badge', TEXT],
      'sub-heading': ['.tours-settings .ts-sub', TEXT],
      'start button': ['.tour-row .btn', TEXT],
      'start face, hovered': ['.tour-row .btn', HOVER_STEP, 'step', 'hover'],
      'start label, hovered': ['.tour-row .btn', TEXT, 'text', 'hover'],
      'switch label': ['.tours-settings .setting-toggle span', TEXT]
    }
  },
  {
    name: 'release-card',
    open: showReleaseCard,
    close: async (page) => {
      await page.locator('[data-release-card]').getByRole('button', { name: 'Later' }).click()
      await page.locator('[data-release-card]').waitFor({ state: 'detached' })
    },
    probes: {
      kicker: ['.release-card .rc-kicker', TEXT],
      sparkle: ['.release-card .rc-kicker .app-icon', DIM],
      title: ['.release-card .rc-title', TEXT],
      body: ['.release-card .rc-body', TEXT],
      later: ['.release-card .btn-ghost', TEXT],
      'show me': ['.release-card .btn-primary', TEXT],
      close: ['.release-card .btn-icon', DIM]
    }
  },
  {
    name: 'daily-tip',
    open: showDailyTip,
    close: async (page) => {
      await page.locator('.daily-tip').getByRole('button', { name: 'Close' }).click()
      await page.locator('.daily-tip').waitFor({ state: 'detached' })
      await putTipsAway(page)
    },
    probes: {
      kicker: ['.daily-tip .dt-kicker', TEXT],
      bulb: ['.daily-tip .dt-kicker .app-icon', DIM],
      title: ['.daily-tip .dt-title', TEXT],
      body: ['.daily-tip .tip-body', TEXT],
      'key chip': ['.daily-tip .tip-body .ql-kbd', TEXT],
      'off link': ['.daily-tip .dt-off', TEXT],
      'off link, hovered': ['.daily-tip .dt-off', TEXT, 'text', 'hover'],
      knew: ['.daily-tip .btn-ghost', TEXT],
      'show me': ['.daily-tip .btn-primary', TEXT],
      close: ['.daily-tip .btn-icon', DIM]
    }
  },
  {
    name: 'tip-show-me',
    open: showTipShowMe,
    close: async (page) => {
      await page.evaluate(() => globalThis.dispatchEvent(new Event('pointerdown')))
      await page.locator('.tip-note').waitFor({ state: 'detached' })
      await putTipsAway(page)
    },
    probes: {
      note: ['.tip-note .tn-text', TEXT],
      keyline: ['.tip-note', DIM, 'border'],
      ring: ['.target-ring', DIM, 'border']
    }
  },
  {
    name: 'tour-done-card',
    open: finishCoreTour,
    close: async (page) => {
      await page.locator('.tour-done').getByRole('button', { name: 'Close' }).click()
      await page.locator('.usb-top input[type="search"]').fill('')
      await leaveTour(page)
    },
    probes: {
      title: ['.tour-done .td-title', TEXT],
      line: ['.tour-done .td-body', TEXT],
      'where line': ['.tour-done .td-foot', TEXT],
      'tour chip': ['.tour-done .td-next .btn', TEXT],
      'tour chip, hovered': ['.tour-done .td-next .btn', TEXT, 'text', 'hover'],
      close: ['.tour-done .btn-icon', DIM]
    }
  },
  {
    name: 'snippets-coach-mark',
    open: showBlankStep,
    close: leaveFollowOnTour,
    probes: {
      'step label': ['.coach-mark .cm-label', TEXT],
      title: ['.coach-mark .cm-title', TEXT],
      body: ['.coach-mark .cm-body', TEXT],
      'blank chip': ['.coach-mark .cm-token', TEXT],
      'sample link': ['.coach-mark .cm-link', TEXT],
      'sample link, hovered': ['.coach-mark .cm-link', TEXT, 'text', 'hover'],
      keyline: ['.coach-mark', DIM, 'border']
    }
  },
  {
    name: 'tour-drop-zone',
    open: showDropZone,
    close: leaveFollowOnTour,
    probes: {
      zone: ['.target-ring.zone', DIM, 'border'],
      'row ring': ['.target-ring:not(.zone)', DIM, 'border'],
      title: ['.coach-mark .cm-title', TEXT],
      'snippet name': ['.coach-mark .cm-name', TEXT],
      body: ['.coach-mark .cm-body', TEXT]
    }
  }
]

// The launcher is a SECOND BrowserWindow with its own card surface, and no
// surface here ever opened it — so its compose panel, body overlay and name
// ghost were only ever measured against the main window's ground.
// Asked of MAIN, not of the page: a hidden BrowserWindow keeps reporting its
// document as visible, so only the window itself knows.
const launcherShown = (app) =>
  app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows().some(
      (w) => w.webContents.getURL().includes('quicklook') && w.isVisible()
    )
  )

// Put away and summoned again: the launcher re-reads the theme only when shown.
async function summonAfresh(app) {
  const main = app.windows().find((w) => !w.url().includes('quicklook'))
  for (const shown of [false, true]) {
    await main.evaluate(() => globalThis.api.quickLookToggle())
    for (let i = 0; i < 50 && (await launcherShown(app)) !== shown; i++) {
      await main.waitForTimeout(100)
    }
  }
}

async function launcherPage(app, page) {
  const open = app.windows().find((w) => w.url().includes('quicklook'))
  // The launcher hides itself whenever something else takes focus — which the
  // merge does, arriving in the main window from a second process. A hidden
  // window produces no frames, so screenshotting it HANGS rather than fails.
  if (open && !(await launcherShown(app))) {
    await page.evaluate(() => globalThis.api.quickLookToggle())
    for (let i = 0; i < 50 && !(await launcherShown(app)); i++) await page.waitForTimeout(100)
  }
  if (open) return open
  const [ql] = await Promise.all([
    app.waitForEvent('window'),
    page.evaluate(() => globalThis.api.quickLookToggle())
  ])
  await ql.waitForLoadState('domcontentloaded')
  await ql.waitForTimeout(200)
  return ql
}

// A named subset while a new surface is being built: the full walk is 20 themes
// across every surface, which is a slow way to find out a selector moved.
const chosenSurfaces = () => {
  const only = process.env.SWEEP_ONLY?.split(',').filter(Boolean)
  return only?.length ? SURFACES.filter((s) => only.includes(s.name)) : SURFACES
}

async function measureHovered(page, what, selector) {
  await page.mouse.move(0, 0)
  await page.waitForTimeout(200)
  const rest = (await page.evaluate(measureProbes, { selectors: { [what]: selector } }))[what]
  if (!rest) return null
  await page.locator(selector).first().hover()
  await page.waitForTimeout(200)
  const baseline = { [what]: rest.face }
  const got = await page.evaluate(measureProbes, { selectors: { [what]: selector }, baseline })
  await page.mouse.move(0, 0)
  return got[what]
}

async function sweepSurface({ app, main, surface, theme, findings, userDataDir }) {
  const page = surface.window === 'launcher' ? await launcherPage(app, main) : main
  await surface.open(page, { userDataDir, app })
  await page.waitForTimeout(120)

  const entries = Object.entries(surface.probes)
  const resting = entries.filter(([, probe]) => probe[3] !== 'hover')
  const selectors = Object.fromEntries(resting.map(([what, [sel]]) => [what, sel]))
  const probe = await page.evaluate(measureProbes, { selectors })
  for (const [what, [sel]] of entries.filter(([, p]) => p[3] === 'hover')) {
    probe[what] = await measureHovered(page, what, sel)
  }

  for (const [what, got] of Object.entries(probe)) {
    if (!got) continue
    const [, floor, channel = 'text'] = surface.probes[what]
    findings.push({ theme, surface: surface.name, what, ...got, floor, channel })
  }
  await surface.close(page)
  await page.waitForTimeout(80)
}

async function main() {
  if (!existsSync(MAIN)) {
    console.error(`Build missing (${MAIN}). Run 'npm run build' first.`)
    process.exit(1)
  }
  const userDataDir = mkdtempSync(join(tmpdir(), 'diffbro-sweep-'))
  const { fingerprintOf: fingerprint } = await import(
    pathToFileURL(join(ROOT, 'src/Modules/Sharing/Infrastructure/PublicKey/fingerprintOf.ts')).href
  )
  // Seed the trust store on disk before launch — the manager reads it on open.
  const keys = [
    { label: 'Ana — work laptop', email: 'ana.petrauskas@example.com' },
    { label: 'Rūta — design', email: 'ruta@example.com' },
    { label: 'Tomas — build box' },
    ...Array.from({ length: 12 }, (_, i) => ({
      label: `Teammate ${String(i + 1).padStart(2, '0')}`,
      email: `teammate${i + 1}@example.com`
    }))
  ].map((k) => {
    const { sign, box } = realKey()
    return { ...k, sign, box, fingerprint: fingerprint(sign, box) }
  })
  writeFileSync(join(userDataDir, 'trusted-keys.json'), JSON.stringify(keys, null, 2))
  // An existing user's profile: no sample offer and no daily tip.
  writeFileSync(
    join(userDataDir, 'onboarding.json'),
    JSON.stringify({ schema: 2, offerTours: true, tours: {}, offer: false, tips: { on: false } })
  )

  const app = await electron.launch({ args: [MAIN, `--user-data-dir=${userDataDir}`] })
  const findings = []
  try {
    const page = await app.firstWindow()
    await page.waitForLoadState('domcontentloaded')
    await page.waitForTimeout(600)
    await loadStructureDiff(page)

    for (const theme of THEMES) {
      await setTheme(page, theme)
      for (const surface of chosenSurfaces()) {
        await sweepSurface({ app, main: page, surface, theme, findings, userDataDir })
      }
      process.stdout.write(`  ${theme.padEnd(9)} ✓\n`)
    }
  } finally {
    await app.close()
    // The two scratch repositories the merge surfaces build, which are real
    // working trees and not worth leaving in the temp dir.
    for (const dir of [conflicted?.dir, openedFiles?.dir, ...walked]) {
      if (dir) rmSync(dir, { recursive: true, force: true })
    }
  }

  report(findings)
}

function report(findings) {
  const surfaces = [...new Set(findings.map((f) => f.surface))]
  for (const surface of surfaces) {
    const rows = findings.filter((f) => f.surface === surface)
    const probes = [...new Set(rows.map((r) => r.what))]
    console.log(`\n${surface}`)
    console.log(`  ${'theme'.padEnd(10)}${probes.map((p) => p.slice(0, 15).padEnd(17)).join('')}`)
    for (const theme of THEMES) {
      const cells = probes.map((p) => {
        const hit = rows.find((r) => r.theme === theme && r.what === p)
        if (!hit) return '—'.padEnd(17)
        const got = hit[hit.channel]
        const mark = got == null || got < hit.floor ? ' ✗' : ''
        return `${String(got)}${mark}`.padEnd(17)
      })
      console.log(`  ${theme.toLowerCase().padEnd(10)}${cells.join('')}`)
    }
  }

  const failed = findings.filter((f) => f[f.channel] == null || f[f.channel] < f.floor)
  console.log('')
  if (!failed.length) {
    console.log(`✓ theme sweep ok — ${findings.length} measurements across ${THEMES.length} themes`)
    return
  }
  console.log(`✗ theme sweep: ${failed.length} measurement(s) under floor:`)
  for (const f of failed) {
    console.log(`  ${f.theme} · ${f.surface} · ${f.what} — ${f[f.channel]} < ${f.floor}`)
  }
  process.exitCode = 1
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
