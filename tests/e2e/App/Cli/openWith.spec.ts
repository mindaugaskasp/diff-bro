import type { Locator, Page } from '@playwright/test'
import { spawn } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  paneLabel,
  skipUnlessWindowsMayShow,
  test
} from '../../Support/fixtures.ts'
import { ELECTRON_BINARY, MAIN_ENTRY, launchEnv } from '../../Support/secondLaunch.ts'

skipUnlessWindowsMayShow('a second instance raises the main window')

// An "Open with" is a SECOND launch carrying paths and no verb — the shape that
// used to exit(1) before a window existed. Only a real process proves it.

interface FixtureFiles {
  readonly dir: string
  readonly alpha: string
  readonly beta: string
  readonly gamma: string
}

interface LaunchedWithFiles {
  readonly profileDir: string
  readonly files: FixtureFiles
  readonly page: Page
  readonly done: () => Promise<void>
}

function openWith(profileDir: string, files: readonly string[]): Promise<void> {
  return new Promise((resolve) => {
    const child = spawn(ELECTRON_BINARY, [MAIN_ENTRY, `--user-data-dir=${profileDir}`, ...files], {
      env: launchEnv(profileDir),
      stdio: 'ignore'
    })
    child.on('exit', () => {
      resolve()
    })
    setTimeout(resolve, 8000)
  })
}

const paneNames = (page: Page): Promise<string[]> => page.locator('.pane-label').allTextContents()

function fixtureFiles(): FixtureFiles {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-openwith-'))
  const placeFile = (name: string, body: string): string => {
    const path = join(dir, name)
    writeFileSync(path, body)
    return path
  }
  return {
    dir,
    alpha: placeFile('alpha.txt', 'one\ntwo\nthree\n'),
    beta: placeFile('beta.txt', 'one\ntwo CHANGED\nthree\n'),
    gamma: placeFile('gamma.txt', 'gamma\n')
  }
}

const newSnippet = (page: Page): Locator => page.getByRole('region', { name: 'New snippet' })
const comparePrompt = (page: Page): Locator => page.getByRole('dialog', { name: /^Compare with/ })
const tabCount = (page: Page): Promise<number> => page.locator('.diff-tabs .tab').count()

async function launchWithFiles(): Promise<LaunchedWithFiles> {
  const profileDir = freshProfileDir()
  const files = fixtureFiles()
  const app = await launchApp(profileDir)
  const page = await firstReadyPage(app)
  const done = async (): Promise<void> => {
    await app.close()
    rmSync(files.dir, { recursive: true, force: true })
    rmSync(profileDir, { recursive: true, force: true })
  }
  return { profileDir, files, page, done }
}

test('one file opened from the OS opens as an unsaved snippet, not half a comparison', async () => {
  const { profileDir, files, page, done } = await launchWithFiles()

  await openWith(profileDir, [files.alpha])
  const doc = newSnippet(page)
  await expect(doc).toBeVisible()
  await expect(doc.getByPlaceholder('Snippet name…')).toHaveValue('alpha.txt')
  await expect(doc.locator('.view-lines')).toContainText('two')
  await expect(doc.locator('.editor-status')).toContainText('not in your library yet')
  await expect(page.locator('.waiting')).toHaveCount(0)
  await done()
})

test('the hand-off to a running app leaves a trail in the log, with no paths', async () => {
  const { profileDir, files, page, done } = await launchWithFiles()
  await openWith(profileDir, [files.alpha])
  await expect(newSnippet(page)).toBeVisible()

  const logs = join(profileDir, 'logs')
  const log = readdirSync(logs)
    .map((name) => readFileSync(join(logs, name), 'utf-8'))
    .join('')
  for (const step of ['lock lost', 'second launch received', 'deliver open-with']) {
    expect(log).toContain(step)
  }
  expect(log).not.toContain('alpha.txt')
  await done()
})

test('a second file asks first; Compare puts the first on the left', async () => {
  const { profileDir, files, page, done } = await launchWithFiles()

  await openWith(profileDir, [files.alpha])
  await expect(newSnippet(page)).toBeVisible()
  await openWith(profileDir, [files.beta])

  const prompt = comparePrompt(page)
  await expect(prompt).toContainText('alpha.txt')
  await prompt.getByRole('button', { name: 'Compare', exact: true }).click()

  await expect(paneLabel(page, 'left')).toContainText('alpha.txt')
  await expect(paneLabel(page, 'right')).toContainText('beta.txt')
  expect(await tabCount(page)).toBe(2)
  await done()
})

test('dismissing the prompt opens the second file in its own tab', async () => {
  const { profileDir, files, page, done } = await launchWithFiles()

  await openWith(profileDir, [files.alpha])
  await expect(newSnippet(page)).toBeVisible()
  await openWith(profileDir, [files.beta])
  await expect(comparePrompt(page)).toBeVisible()
  await page.keyboard.press('Escape')

  await expect(newSnippet(page).getByPlaceholder('Snippet name…')).toHaveValue('beta.txt')
  expect(await tabCount(page)).toBe(2)
  await done()
})

test('with the first file closed, a second opens without asking', async () => {
  const { profileDir, files, page, done } = await launchWithFiles()

  await openWith(profileDir, [files.alpha])
  await expect(newSnippet(page)).toBeVisible()
  await page.getByRole('button', { name: /^Close alpha\.txt/ }).click()
  await expect(newSnippet(page)).toHaveCount(0)

  await openWith(profileDir, [files.beta])
  await expect(newSnippet(page).getByPlaceholder('Snippet name…')).toHaveValue('beta.txt')
  await expect(comparePrompt(page)).toHaveCount(0)
  await done()
})

// Two files at once once meant "Unknown command: <second path>" and exit(1) before any window.
test('two files selected at once open together instead of refusing to launch', async () => {
  const profileDir = freshProfileDir()
  const files = fixtureFiles()
  const app = await launchApp(profileDir)
  const page = await firstReadyPage(app)

  await openWith(profileDir, [files.alpha, files.beta])

  await expect(page.getByText('alpha.txt').first()).toBeVisible()
  await expect(page.getByText('beta.txt').first()).toBeVisible()
  expect(await page.locator('.diff-tabs .tab').count()).toBe(1)

  await app.close()
  rmSync(files.dir, { recursive: true, force: true })
  rmSync(profileDir, { recursive: true, force: true })
})

test('the app still starts when handed a path, rather than treating it as a command', async () => {
  const profileDir = freshProfileDir()
  const files = fixtureFiles()
  const app = await launchApp(profileDir)
  const page = await firstReadyPage(app)

  await openWith(profileDir, [files.alpha, files.beta, files.gamma])
  await expect.poll(async () => page.locator('.diff-tabs .tab').count(), { timeout: 8000 }).toBe(2)
  expect(await paneNames(page)).toBeTruthy()

  await app.close()
  rmSync(files.dir, { recursive: true, force: true })
  rmSync(profileDir, { recursive: true, force: true })
})
