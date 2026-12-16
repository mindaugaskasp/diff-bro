import type { Locator, Page } from '@playwright/test'
import { existsSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import {
  closeComparison,
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  openSettingsPage,
  saveSettings,
  test
} from '../../Support/fixtures.ts'
import { fileText } from '../../Support/fileText.ts'

// The session is sealed in main and read back before the window takes input, so
// these relaunch one profile themselves rather than use the per-test `app` fixture.

const tabs = (page: Page): Locator => page.locator('.diff-tabs .tab')
const inDiff = (page: Page, text: string): Locator =>
  page.locator('.diff-container').getByText(text)
const reopenToggle = (page: Page): Locator =>
  page.getByRole('checkbox', { name: 'Reopen the comparisons that were open when I quit' })
const addTab = (page: Page): Locator =>
  page.locator('.diff-tabs').getByRole('button', { name: 'New comparison', exact: true })

async function compare(page: Page, left: string, right: string): Promise<void> {
  await page.getByRole('button', { name: 'Paste mode' }).click()
  await page.getByPlaceholder('Paste or type the original text').fill(left)
  await page.getByPlaceholder('Paste or type the changed text').fill(right)
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.locator('.diff-container')).toBeVisible()
}

const sessionPath = (profileDir: string): string => join(profileDir, 'session.json')

function storedSession(profileDir: string): unknown {
  const stored: unknown = JSON.parse(readFileSync(sessionPath(profileDir), 'utf-8'))
  return typeof stored === 'object' && stored !== null ? Reflect.get(stored, 'data') : undefined
}

function storedLength(profileDir: string): number | undefined {
  if (!existsSync(sessionPath(profileDir))) return 0
  const session = storedSession(profileDir)
  return typeof session === 'string' || Array.isArray(session) ? session.length : undefined
}

// The write is debounced: wait for it on disk, or a close mid-debounce tests the timing.
async function sessionOnDisk(profileDir: string): Promise<string> {
  await expect.poll(() => storedLength(profileDir), { timeout: 5000 }).toBeGreaterThan(0)
  return readFileSync(sessionPath(profileDir), 'utf-8')
}

test('the comparisons that were open come back after a quit', async () => {
  const profileDir = freshProfileDir()
  try {
    let app = await launchApp(profileDir)
    let page = await firstReadyPage(app)

    await compare(page, 'first-left', 'first-right')
    await addTab(page).click()
    await compare(page, 'second-left', 'second-right')
    await tabs(page).first().click()
    await expect(inDiff(page, 'first-left').first()).toBeVisible()

    // Sealed with the vault key: the pasted text is not in the file.
    const raw = await sessionOnDisk(profileDir)
    expect(raw).not.toContain('second-left')
    await app.close()

    app = await launchApp(profileDir)
    page = await firstReadyPage(app)

    await expect(tabs(page)).toHaveCount(2)
    await expect(inDiff(page, 'first-left').first()).toBeVisible()
    await expect(inDiff(page, 'second-left')).toHaveCount(0)
    await tabs(page).nth(1).click()
    await expect(inDiff(page, 'second-left').first()).toBeVisible()
    await app.close()
  } finally {
    rmSync(profileDir, { recursive: true, force: true })
  }
})

test('turning the setting off forgets the session and stops storing one', async () => {
  const profileDir = freshProfileDir()
  try {
    let app = await launchApp(profileDir)
    let page = await firstReadyPage(app)

    await compare(page, 'private-left', 'private-right')
    await sessionOnDisk(profileDir)

    await openSettingsPage(page, 'Storage')
    await reopenToggle(page).click()
    // Off forgets what was already stored, not only the next write.
    await expect.poll(() => storedSession(profileDir)).toBeUndefined()
    await saveSettings(page)

    await compare(page, 'more-left', 'more-right')
    await expect.poll(() => fileText(sessionPath(profileDir))).not.toContain('data')
    await app.close()

    app = await launchApp(profileDir)
    page = await firstReadyPage(app)
    await expect(page.getByText('What are you comparing?')).toBeVisible()
    await openSettingsPage(page, 'Storage')
    await expect(reopenToggle(page)).not.toBeChecked()
    await app.close()
  } finally {
    rmSync(profileDir, { recursive: true, force: true })
  }
})

test('closing the last comparison leaves the next launch empty', async () => {
  const profileDir = freshProfileDir()
  try {
    let app = await launchApp(profileDir)
    let page = await firstReadyPage(app)

    await compare(page, 'transient', 'TRANSIENT')
    await sessionOnDisk(profileDir)

    await closeComparison(page)
    await expect(page.getByText('What are you comparing?')).toBeVisible()
    await expect.poll(() => storedSession(profileDir)).toBeUndefined()
    await app.close()

    app = await launchApp(profileDir)
    page = await firstReadyPage(app)
    await expect(page.getByText('What are you comparing?')).toBeVisible()
    await expect(tabs(page)).toHaveCount(0)
    await app.close()
  } finally {
    rmSync(profileDir, { recursive: true, force: true })
  }
})
