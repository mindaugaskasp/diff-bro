import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import {
  docActions,
  enterPasteMode,
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  markSecret,
  openMenu,
  openNewSnippet,
  test
} from '../../Support/fixtures.ts'
import { clipboardText } from '../../Support/clipboard.ts'
import { typeInEditor } from '../../Support/monaco.ts'

// The FileDropList Explorer pastes: the format Electron cannot write and the
// PowerShell hand-off does, invisible to the mac/Linux flavours.
const shellDropList = (): string[] => {
  try {
    const out = execFileSync(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-STA',
        '-Command',
        'Get-Clipboard -Format FileDropList | ForEach-Object { $_.FullName }'
      ],
      { encoding: 'utf8' }
    )
    return out
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
  } catch {
    return []
  }
}

interface RawFlavours {
  readonly plist: string
  readonly uris: string
  readonly gnome: string
}

// main is bundled to one file, so clipboardFilePaths cannot be imported there: the
// raw flavours are read out of the real OS clipboard and decoded here.
const readBackPaths = async (app: ElectronApplication): Promise<string[]> => {
  if (process.platform === 'win32') return shellDropList()
  const raw: RawFlavours = await app.evaluate(async ({ clipboard }) => {
    const entries = await clipboard.read()
    const flavour = async (format: string): Promise<string> => {
      const native = `electron application/osclipboard;format="${format}"`
      for (const entry of entries) {
        const type = entry.types.find((held) => held === format || held === native)
        const held = type === undefined ? null : await entry.getType(type)
        if (held instanceof Blob) return held.text()
      }
      return ''
    }
    return {
      plist: await flavour('NSFilenamesPboardType'),
      uris: await flavour('text/uri-list'),
      gnome: await flavour('x-special/gnome-copied-files')
    }
  })
  const fromPlist = [...raw.plist.matchAll(/<string>([\s\S]*?)<\/string>/g)].map(
    (match) => match[1]
  )
  const fromUris = `${raw.uris}\n${raw.gnome}`
    .split(/\r?\n/)
    .filter((line) => line.startsWith('file://'))
    .map((line) => decodeURIComponent(line.slice('file://'.length)))
  return [...new Set([...fromPlist, ...fromUris])].filter(
    (path): path is string => path !== undefined && path !== ''
  )
}

// The Windows clipboard outlives the run, so a prior run's entry could satisfy a poll.
const clearClipboard = (app: ElectronApplication): Promise<void> =>
  app.evaluate(({ clipboard }) => {
    clipboard.clear()
  })

// Matched by name: a bare "non-empty" poll can latch a prior test's swept path.
const waitForCopiedPath = async (app: ElectronApplication, pattern: RegExp): Promise<string> => {
  let found: string | undefined
  await expect
    .poll(
      async () => {
        found = (await readBackPaths(app)).find((path) => pattern.test(path))
        return found === undefined ? 0 : 1
      },
      { timeout: 10_000 }
    )
    .toBe(1)
  if (found === undefined) throw new Error(`nothing on the clipboard matches ${String(pattern)}`)
  return found
}

// The legacy adapter answers a bare boolean; the bridge's types do not list it.
const canCopyAsFile = (page: Page): Promise<boolean> =>
  page.evaluate(async () => {
    const check: unknown = Reflect.get(window.api, 'canCopyAsFile')
    if (typeof check !== 'function') throw new TypeError('window.api has no canCopyAsFile')
    const answer: unknown = await Reflect.apply(check, window.api, [])
    return answer === true
  })

interface NewSnippet {
  readonly name: string
  readonly body: string
  readonly isSecret?: boolean
}

// Monaco needs typed input, not fill(); the copy pair lives on the read-only view.
async function addSnippet(
  page: Page,
  { name, body, isSecret = false }: NewSnippet
): Promise<Locator> {
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await editor.getByPlaceholder('Snippet name…').fill(name)
  await typeInEditor(editor, body)
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(editor).toBeHidden()
  if (isSecret) await markSecret(page, name)
  await page.locator('.snippets-section .row', { hasText: name }).first().locator('.entry').click()
  const view = page.getByRole('region', { name: 'Snippet', exact: true })
  await expect(view).toBeVisible()
  await expect(view).toBeVisible()
  return view
}

async function copyAsFileItem(page: Page): Promise<Locator> {
  await docActions(page).getByRole('button', { name: 'More snippet actions' }).click()
  return page.getByRole('menuitem', { name: 'Copy as File' })
}

test('copying a snippet as a file puts a real file on the clipboard', async ({ app, page }) => {
  test.skip(!(await canCopyAsFile(page)), 'this platform cannot carry a file on the clipboard')

  await addSnippet(page, { name: 'E2E copy target', body: 'alpha' })
  await clearClipboard(app)
  await (await copyAsFileItem(page)).click()

  const path = await waitForCopiedPath(app, /E2E-copy-target\.\w+$/)
  expect(readFileSync(path, 'utf-8')).toContain('alpha')
})

test('copy content puts text, and no file, on the clipboard', async ({ app, page }) => {
  await addSnippet(page, { name: 'E2E text only', body: 'just text' })
  await docActions(page).getByRole('button', { name: 'Copy', exact: true }).click()

  await expect.poll(() => clipboardText(app)).toBe('just text')
  expect(await readBackPaths(app)).toEqual([])
})

// A staged file is plaintext on disk, which "secret" promises never to leave.
test('a secret snippet offers Copy content but never Copy as file', async ({ page }) => {
  test.skip(!(await canCopyAsFile(page)), 'this platform cannot carry a file on the clipboard')

  await addSnippet(page, { name: 'E2E secret', body: 'sk-live-xxxx', isSecret: true })
  await expect(docActions(page).getByRole('button', { name: 'Copy', exact: true })).toBeVisible()
  await expect(await copyAsFileItem(page)).toBeDisabled()
})

test('copying the diff as a file writes a patch, not the diff text', async ({ app, page }) => {
  test.skip(!(await canCopyAsFile(page)), 'this platform cannot carry a file on the clipboard')

  const left = page.getByPlaceholder('Paste or type the original text')
  if (!(await left.isVisible().catch(() => false))) {
    await enterPasteMode(page)
  }
  await left.fill('one\ntwo\n')
  await page.getByPlaceholder('Paste or type the changed text').fill('one\nTWO\n')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()

  await clearClipboard(app)
  await openMenu(page, 'Edit', 'Copy', 'Diff as File')

  const path = await waitForCopiedPath(app, /\.patch$/)
  const patch = readFileSync(path, 'utf-8')
  expect(patch).toContain('-two')
  expect(patch).toContain('+TWO')
})

const stagedState = (path: string): 'present' | 'gone' => {
  try {
    readFileSync(path, 'utf-8')
    return 'present'
  } catch {
    return 'gone'
  }
}

test('the quit sweep removes staged plaintext', async ({ app, page }) => {
  test.skip(!(await canCopyAsFile(page)), 'this platform cannot carry a file on the clipboard')

  await addSnippet(page, { name: 'E2E ephemeral', body: 'transient' })
  await clearClipboard(app)
  await (await copyAsFileItem(page)).click()
  const staged = await waitForCopiedPath(app, /E2E-ephemeral\.\w+$/)
  expect(readFileSync(staged, 'utf-8')).toBe('transient')

  await app.evaluate(({ app: electronApp }) => electronApp.emit('will-quit'))
  await expect.poll(() => stagedState(staged)).toBe('gone')
})

// The launch sweep exists because a crash skips will-quit, so only a relaunch proves it.
test('staged plaintext does not survive a relaunch that skipped the quit sweep', async () => {
  test.setTimeout(90_000)
  const dir = freshProfileDir()
  let app = await launchApp(dir)
  const page = await firstReadyPage(app)
  test.skip(!(await canCopyAsFile(page)), 'this platform cannot carry a file on the clipboard')

  let staged = ''
  try {
    await addSnippet(page, { name: 'E2E crash victim', body: 'plaintext' })
    await clearClipboard(app)
    await (await copyAsFileItem(page)).click()
    staged = await waitForCopiedPath(app, /E2E-crash-victim\.\w+$/)
    expect(readFileSync(staged, 'utf-8')).toBe('plaintext')
  } finally {
    // SIGKILL: a graceful close fires will-quit, whose sweep races exit for the file.
    const main = app.process()
    main.kill('SIGKILL')
    await new Promise((resolve) => main.once('exit', resolve))
  }
  expect(stagedState(staged)).toBe('present')

  app = await launchApp(dir)
  try {
    await firstReadyPage(app)
    await expect.poll(() => stagedState(staged)).toBe('gone')
  } finally {
    await app.close()
  }
})

test('Copy as file acknowledges with a notice, and Copy keeps its own confirm', async ({
  page
}) => {
  test.skip(!(await canCopyAsFile(page)), 'this platform cannot carry a file on the clipboard')

  await addSnippet(page, { name: 'E2E flash target', body: 'alpha' })
  await (await copyAsFileItem(page)).click()
  await expect(page.locator('.notice')).toContainText(/Copied/)
  await expect(docActions(page).getByRole('button', { name: 'Copy', exact: true })).not.toHaveClass(
    /copied/
  )
})
