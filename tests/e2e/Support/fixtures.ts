import {
  type ElectronApplication,
  type Locator,
  type Page,
  test as playwrightTest,
  _electron as electron,
  expect
} from '@playwright/test'
import { execSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { loggedErrors } from '../../../scripts/lib/packagedSmoke.ts'
import { settingsGroups } from '../../../src/Modules/Settings/Domain/Navigation/settingsGroups.ts'
import { MAIN_ENTRY } from './secondLaunch.ts'
import { workerEnv } from './workerEnv.ts'

// An existing user's profile by default: no sample offer, no daily tip. `{ isFreshInstall: true }` offers both.
const SEEN_ONBOARDING = {
  schema: 2,
  offerTours: true,
  tours: {},
  offer: false,
  tips: { on: false }
}

// Network sharing (on by default) disables offline people in the Share dialog.
export function withoutLan(dir: string): string {
  writeFileSync(join(dir, 'lan.json'), JSON.stringify({ enabled: false }))
  return dir
}

export const turnLanOff = (page: Page): Promise<unknown> =>
  page.evaluate(() => window.api.updateSharing({ isEnabled: false }))

// macOS keeps Electron's logs in ~/Library/Logs, shared with every other run and the real app.
const logDirOf = (profileDir: string): string => join(profileDir, 'logs')

// A throwaway userData dir: a run never touches the developer's own data or lock.
// Network sharing is off unless a spec asks for it: it opens real sockets on the host's LAN.
export function freshProfileDir({
  isFreshInstall = false,
  hasLan = false
}: { readonly isFreshInstall?: boolean; readonly hasLan?: boolean } = {}): string {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-e2e-'))
  writeFileSync(join(dir, 'log-location.json'), JSON.stringify({ dir: logDirOf(dir) }))
  if (!hasLan) withoutLan(dir)
  if (!isFreshInstall) writeFileSync(join(dir, 'onboarding.json'), JSON.stringify(SEEN_ONBOARDING))
  return dir
}

// A macOS host run never puts a window on the developer's screen; `E2E_VISIBLE=1` opts a Mac in.
const canShowWindows = (): boolean =>
  process.platform !== 'darwin' || process.env['E2E_VISIBLE'] === '1'

// `show: false` on every window; Chromium still renders offscreen.
const hiddenArgs = (): string[] => (canShowWindows() ? [] : ['--hidden'])

type LaunchOptions = NonNullable<Parameters<typeof electron.launch>[0]>

// The BUILT app against a given userData dir. A launch is handed over once the
// window exists: an evaluate sent before it can lose its answer (#291).
export async function launchApp(
  profileDir: string,
  { args = [], ...options }: Omit<LaunchOptions, 'args'> & { readonly args?: string[] } = {}
): Promise<ElectronApplication> {
  const app = await electron.launch({
    args: [MAIN_ENTRY, `--user-data-dir=${profileDir}`, ...hiddenArgs(), ...args],
    env: workerEnv(profileDir),
    ...options
  })
  await app.firstWindow()
  return app
}

// For a scenario that has to show a window: Quick Look, a second instance, a CLI delivery.
export function skipUnlessWindowsMayShow(reason: string): void {
  test.skip(!canShowWindows(), `${reason}: shows a window; on a Mac only with E2E_VISIBLE=1`)
}

const APPS = new WeakMap<Page, ElectronApplication>()

// The app a page belongs to; the menu helpers drive the native bar through it on macOS.
function electronAppOf(page: Page): ElectronApplication {
  const app = APPS.get(page)
  if (!app) throw new Error('a page reached without firstReadyPage has no app')
  return app
}

// The first window, loaded and ready to assert against.
export async function firstReadyPage(app: ElectronApplication): Promise<Page> {
  const page = await app.firstWindow()
  await page.waitForLoadState('domcontentloaded')
  APPS.set(page, app)
  return page
}

function logTextsIn(logDir: string): string[] {
  try {
    return readdirSync(logDir).map((name) => readFileSync(join(logDir, name), 'utf8'))
  } catch {
    return []
  }
}

// Renderer lines are the page fixture's to judge; everything else in the log is main's.
function mainSideErrors(logDir: string, since: number): string[] {
  return loggedErrors(logTextsIn(logDir).join('\n'), since).filter(
    (line) => !line.startsWith('[renderer] ')
  )
}

// The same benign framework noise the app itself ignores.
const NOISE = /cancell?ed|ResizeObserver loop|^Script error\.?$/i

interface Fixtures {
  readonly isFreshInstall: boolean
  readonly hasLan: boolean
  readonly profileDir: string
  readonly app: ElectronApplication
  readonly page: Page
}

export const test = playwrightTest.extend<Fixtures>({
  isFreshInstall: [false, { option: true }],
  hasLan: [false, { option: true }],
  profileDir: async ({ isFreshInstall, hasLan }, use) => {
    const dir = freshProfileDir({ isFreshInstall, hasLan })
    await use(dir)
    rmSync(dir, { recursive: true, force: true })
  },
  // Traced throughout, the trace kept only when the test fails; a main-process
  // error logged during a passing test fails it.
  app: async ({ profileDir }, use) => {
    const since = Date.now()
    const app = await launchApp(profileDir)
    const logDir = logDirOf(profileDir)
    // No DOM snapshots: they cost a third of every run, and a failure keeps its actions and screencast.
    await app.context().tracing.start({ screenshots: true, snapshots: false, sources: true })
    await use(app)
    const run = test.info()
    const hasFailed = run.status !== run.expectedStatus
    const tracePath = run.outputPath('trace.zip')
    await app.context().tracing.stop(hasFailed ? { path: tracePath } : {})
    if (hasFailed) await run.attach('trace', { path: tracePath, contentType: 'application/zip' })
    await app.close()
    const logged = mainSideErrors(logDir, since)
    if (logged.length > 0 && !hasFailed) {
      throw new Error(`the main process logged an error during this test: ${logged.join(' · ')}`)
    }
  },
  // Every test also detects an uncaught renderer error, thrown or shown in the error dialog.
  page: async ({ app }, use) => {
    const page = await firstReadyPage(app)
    const thrown: string[] = []
    page.on('pageerror', (error) => thrown.push(error.message))
    await use(page)
    const shown = await page
      .getByRole('dialog', { name: 'Something went wrong' })
      .locator('.err-msg')
      .allTextContents()
      .catch((): string[] => [])
    const seen = [...thrown, ...shown].filter((message) => !NOISE.test(message))
    if (seen.length > 0) {
      throw new Error(`the renderer reported an error during this test: ${seen.join(' · ')}`)
    }
  }
})

// Exact first, then substring; a substring that hits twice is refused rather than guessed.
export async function clickAppMenuItem(app: ElectronApplication, label: string): Promise<void> {
  await app.evaluate(({ Menu }, wanted) => {
    const matching = (
      entries: readonly Electron.MenuItem[],
      isWanted: (named: string) => boolean
    ): Electron.MenuItem[] =>
      entries.flatMap((entry) => [
        ...(isWanted(entry.label) ? [entry] : []),
        ...(entry.submenu ? matching(entry.submenu.items, isWanted) : [])
      ])
    const all = Menu.getApplicationMenu()?.items ?? []
    const exact = matching(all, (named) => named === wanted)
    const found = exact.length > 0 ? exact : matching(all, (named) => named.includes(wanted))
    const [only, ...others] = found
    if (others.length > 0) {
      throw new Error(
        `ambiguous application menu item "${wanted}": ${found.map((entry) => entry.label).join(', ')}`
      )
    }
    if (!only) throw new Error(`application menu item not found: ${wanted}`)
    // Electron types MenuItem.click as a bare Function, which typescript-eslint refuses to call.
    Reflect.apply(only.click, only, [])
  }, label)
}

// macOS renders no in-window menu bar, so every menu helper has two paths.
const isNativeMenu = (): boolean => process.platform === 'darwin'

// Settings through the path a user takes: the File menu.
export async function openSettings(page: Page): Promise<void> {
  if (isNativeMenu()) await clickAppMenuItem(electronAppOf(page), 'Settings')
  else await openMenu(page, 'File', 'Settings…')
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible()
}

const ENGLISH: unknown = JSON.parse(
  readFileSync(new URL('../../../src/Shared/I18n/en.json', import.meta.url), 'utf8')
)

function enLabel(key: string): string {
  const label: unknown = key
    .split('.')
    .reduce<unknown>(
      (node, part) =>
        typeof node === 'object' && node !== null ? Reflect.get(node, part) : undefined,
      ENGLISH
    )
  if (typeof label !== 'string') throw new Error(`no English label for ${key}`)
  return label
}

const SETTINGS_GROUP_OF = new Map(
  settingsGroups(true).flatMap((group) =>
    group.pages.map((settingsPage) => [enLabel(settingsPage.labelKey), enLabel(group.labelKey)])
  )
)

export async function openSettingsPage(page: Page, name: string): Promise<Locator> {
  const group = SETTINGS_GROUP_OF.get(name)
  if (group === undefined) throw new Error(`no Settings page named ${name}`)
  const dialog = page.getByRole('dialog', { name: 'Settings' })
  if (!(await dialog.isVisible())) await openSettings(page)
  const nav = dialog.locator('.settings-nav')
  const entry = nav.getByRole('button', { name, exact: true })
  if (!(await entry.isVisible()))
    await nav.getByRole('button', { name: group, exact: true }).click()
  await entry.click()
  await expect(entry).toHaveAttribute('aria-current', 'page')
  return dialog
}

// Settings edits are a draft: Save writes them, so Close then leaves without asking.
export async function saveSettings(page: Page): Promise<void> {
  const panel = page.locator('[data-tour="settings"]')
  const save = panel.locator(':scope > .dialog-actions .btn-primary')
  if (await save.isEnabled()) {
    await save.click()
    await expect(save).toBeDisabled()
  }
  await closeSettings(page)
  await expect(panel).toBeHidden()
}

export async function closeSettings(page: Page): Promise<void> {
  await page.locator('[data-tour="settings"] > .dialog-actions .btn-ghost').click()
}

// Scoped to `.toolbar` (the in-app MenuBar has its own View), and matched by prefix:
// the count chip makes the name "View 1" once an option is off its default.
export async function openViewMenu(page: Page): Promise<Locator> {
  const panel = page.getByRole('group', { name: 'View' })
  if (await panel.isVisible()) return panel
  await page
    .locator('.toolbar')
    .getByRole('button', { name: /^View\b/ })
    .click()
  await expect(panel).toBeVisible()
  return panel
}

export async function closeViewMenu(page: Page): Promise<void> {
  await page.keyboard.press('Escape')
  await expect(page.getByRole('group', { name: 'View' })).toBeHidden()
}

// The panel's backdrop would take the next click, so it is closed again.
export async function setViewOption(page: Page, name: string | RegExp, isOn = true): Promise<void> {
  const panel = await openViewMenu(page)
  const box = panel.getByRole('checkbox', { name })
  await (isOn ? box.check() : box.uncheck())
  await closeViewMenu(page)
}

// The in-app menu bar (Windows/Linux), scoped to the bar: the sidebar's section
// filter names the same words. A submenu is hovered, since a click toggles it shut.
export async function openMenu(
  ...[page, top, sub, leaf]: [Page, string, string, string?]
): Promise<void> {
  if (isNativeMenu()) {
    await clickAppMenuItem(electronAppOf(page), leaf ?? sub)
    return
  }
  await page.locator('.menubar').getByRole('button', { name: top, exact: true }).click()
  const menu = page.locator('.menubar .menu > .dropdown')
  if (leaf === undefined) {
    await menu.locator(':scope > .item', { hasText: sub }).click()
    return
  }
  await menu.locator(':scope > .submenu > .item', { hasText: sub }).hover()
  await menu.locator('.flyout .item', { hasText: leaf }).click()
}

const isLostContext = (error: unknown): boolean =>
  error instanceof Error && error.message.includes('Execution context was destroyed')

// Playwright's link to main drops its context under load; the stubs below are idempotent.
async function retriedInMain(stubbing: () => Promise<void>, attempt = 1): Promise<void> {
  try {
    await stubbing()
  } catch (error) {
    if (attempt >= 3 || !isLostContext(error)) throw error
    await retriedInMain(stubbing, attempt + 1)
  }
}

// Answer a confirm dialog in main: which button the user pressed.
export async function stubMessageBox(app: ElectronApplication, response = 1): Promise<void> {
  await retriedInMain(() =>
    app.evaluate(({ dialog }, pressed) => {
      Object.assign(dialog, { showMessageBox: async () => Promise.resolve({ response: pressed }) })
    }, response)
  )
}

// The native save and open dialogs, answered in main so file flows are deterministic.
export async function stubSaveDialog(app: ElectronApplication, filePath: string): Promise<void> {
  await retriedInMain(() =>
    app.evaluate(({ dialog }, picked) => {
      Object.assign(dialog, {
        showSaveDialog: async () => Promise.resolve({ canceled: false, filePath: picked })
      })
    }, filePath)
  )
}

export async function stubOpenDialog(
  app: ElectronApplication,
  filePaths: string | readonly string[]
): Promise<void> {
  await retriedInMain(() =>
    app.evaluate(({ dialog }, paths) => {
      Object.assign(dialog, {
        showOpenDialog: async () => Promise.resolve({ canceled: false, filePaths: paths })
      })
    }, [filePaths].flat())
  )
}

export const paneLabel = (page: Page, side: 'left' | 'right'): Locator =>
  page.locator(`.pane-label[data-side="${side}"]`)

export async function pickSide(
  ...[app, side, filePath]: [ElectronApplication, 'left' | 'right', string | readonly string[]]
): Promise<void> {
  await stubOpenDialog(app, filePath)
  await clickAppMenuItem(app, side === 'left' ? 'Open Left' : 'Open Right')
}

export async function openSide(
  ...[app, page, side, filePath]: [ElectronApplication, Page, 'left' | 'right', string]
): Promise<void> {
  await pickSide(app, side, filePath)
  await expect(paneLabel(page, side)).toHaveText(basename(filePath))
}

export { expect }

// The start surface offers Pasted text; once a comparison is up, the toolbar's Paste mode does.
export async function enterPasteMode(page: Page): Promise<void> {
  const start = page.locator('.start-surface').getByRole('button', { name: 'Pasted text' })
  const toggle = page.locator('.toolbar').getByRole('button', { name: 'Paste mode' })
  await start.or(toggle).first().waitFor()
  await ((await start.isVisible()) ? start : toggle).click()
}

// Not by role: the empty-state call to action shares the accessible name.
export const newSnippetButton = (page: Page): Locator => page.locator('[data-tour="snippet-new"]')

export async function showPanel(page: Page, panel: string): Promise<void> {
  const show = page.getByRole('button', { name: 'Show the sidebar' })
  if ((await show.count()) > 0) {
    await page.locator('.sidebar-strip').hover()
    await show.click()
  }
  const choice = page.locator(`.sidebar-nav [data-value="${panel}"]`)
  if ((await choice.getAttribute('aria-pressed')) !== 'true') await choice.click()
}

// The # scope in the sidebar search (#121): picking the scoped tag again clears it.
export async function pickTag(page: Page, name: string): Promise<void> {
  const chip = page.locator('.usb-top .scope-chip')
  if ((await chip.count()) > 0 && (await chip.locator('.scope-text').innerText()) === name) {
    await chip.getByRole('button').click()
    return
  }
  await page.locator('.usb-top input[type="search"]').fill(`#${name}`)
  await page.locator('.usb-top .scope-list li', { hasText: new RegExp(`^${name}$`) }).click()
  await expect(chip.locator('.scope-text')).toHaveText(name)
}

export const docActions = (page: Page): Locator => page.locator('#toolbar-doc-actions')

export const snippetMoreMenu = (page: Page): Locator =>
  docActions(page).getByRole('button', { name: 'More snippet actions' })

// Secret lives in the row's right-click menu, so a snippet is saved before it is marked.
export async function markSecret(page: Page, name: string | RegExp, isOn = true): Promise<void> {
  await page.locator('.snippets-section .row', { hasText: name }).first().click({ button: 'right' })
  const choice = page.getByRole('menuitemcheckbox', { name: 'Secret' })
  await expect(choice).toHaveAttribute('aria-checked', String(!isOn))
  await choice.click()
  await expect(choice).toHaveCount(0)
}

// It re-titles itself (New / Edit / Snippet); only the active tab's is visible.
export const snippetDoc = (page: Page): Locator => page.locator('.snippet-doc:visible')

export async function closeSnippet(page: Page): Promise<void> {
  await page.locator('.diff-tabs .tab.active .tab-close').click()
  await expect(snippetDoc(page)).toHaveCount(0)
}

// A press on the content starts editing in place.
export async function editInPlace(page: Page): Promise<Locator> {
  const doc = snippetDoc(page)
  await doc.locator('.editor-area').click({ position: { x: 90, y: 14 } })
  await expect(page.getByRole('region', { name: 'Edit snippet' })).toBeVisible()
  return doc
}

// Closing the tab abandons a comparison; unsaved work asks first.
export async function closeComparison(page: Page): Promise<void> {
  await page.locator('.diff-tabs .tab.active .tab-close').click()
  const confirm = page.getByRole('dialog', { name: 'Close comparison?' })
  if (await confirm.isVisible().catch(() => false)) {
    await confirm.getByRole('button', { name: 'Close it' }).click()
  }
}

export async function openNewSnippet(page: Page): Promise<void> {
  await showPanel(page, 'snippets')
  await newSnippetButton(page).click()
}

function systemPython(): string | null {
  try {
    const found = execSync('command -v python3', { shell: '/bin/sh' }).toString().trim()
    return found === '' ? null : found
  } catch {
    return null
  }
}

// The runner specs drive the system's python3; without one they skip rather than fail to load.
export const PYTHON = systemPython()

export async function enablePython(app: ElectronApplication, page: Page): Promise<unknown> {
  if (PYTHON === null) throw new Error('no python3 on this machine')
  await stubMessageBox(app, 1)
  await stubOpenDialog(app, PYTHON)
  return page.evaluate(() => window.api.enableLanguage({ language: 'python' }))
}

export const outputPane = (page: Page): Locator => page.getByRole('region', { name: 'Output' })
