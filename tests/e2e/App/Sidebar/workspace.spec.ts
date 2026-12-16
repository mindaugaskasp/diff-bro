import type { Locator, Page } from '@playwright/test'
import { rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  docActions,
  expect,
  freshProfileDir,
  openNewSnippet,
  test
} from '../../Support/fixtures.ts'

const nav = (page: Page): Locator => page.getByRole('navigation', { name: 'Sidebar' })
const navItem = (page: Page, name: string): Locator =>
  nav(page).getByRole('button', { name: new RegExp(`^${name}`) })

test('the segmented control opens one panel at a time, starting on Home', async ({ page }) => {
  await expect(navItem(page, 'Home')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('heading', { name: 'Recent' })).toBeVisible()

  await navItem(page, 'Tools').click()
  await expect(navItem(page, 'Tools')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByPlaceholder('Find a tool')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Recent' })).toHaveCount(0)
})

test('the open panel survives a relaunch of the window state', async ({ page }) => {
  await navItem(page, 'Snippets').click()
  await page.reload()
  await expect(navItem(page, 'Snippets')).toHaveAttribute('aria-pressed', 'true')
})

test('Diffs splits mine from received', async ({ page }) => {
  await navItem(page, 'Diffs').click()
  const mine = page.getByRole('button', { name: /^Mine/ })
  const received = page.getByRole('button', { name: /^Received/ })
  await expect(mine).toHaveAttribute('aria-pressed', 'true')
  await received.click()
  await expect(received).toHaveAttribute('aria-pressed', 'true')
})

test('Mine and Received are the Diffs header, not a row of their own', async ({ page }) => {
  await navItem(page, 'Diffs').click()
  const head = page.locator('.diffs-panel .section-head')
  const mine = head.getByRole('button', { name: /^Mine/ })
  const received = head.getByRole('button', { name: /^Received/ })
  await expect(mine).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.diffs-panel .seg')).toHaveCount(0)
  expect(await mine.evaluate((element) => getComputedStyle(element).boxShadow)).toMatch(/inset/)

  await received.click()
  await expect(head.getByRole('button', { name: 'Import a shared diff' })).toBeVisible()
})

// How far the empty note's own content sits off its section's centre line.
const emptyOffCentre = (page: Page): Promise<number> =>
  page.locator('.diffs-panel .section-body').evaluate((body) => {
    const line = body.querySelector('.empty-note')
    if (line === null) throw new Error('the section has no empty note')
    const range = document.createRange()
    range.selectNodeContents(line)
    const content = range.getBoundingClientRect()
    const box = body.getBoundingClientRect()
    return Math.abs(content.left + content.width / 2 - (box.left + box.width / 2))
  })

test('an empty Received list centres its note, as an empty Mine does', async ({ page }) => {
  await navItem(page, 'Diffs').click()
  expect(await emptyOffCentre(page)).toBeLessThanOrEqual(2)
  await page.getByRole('button', { name: /^Received/ }).click()
  await expect(page.locator('.diffs-panel .empty-note')).toBeVisible()
  expect(await emptyOffCentre(page)).toBeLessThanOrEqual(2)
})

// Where the empty note's words are drawn, so switching sides can be held still.
const emptyWordsAt = (page: Page): Promise<{ readonly left: number; readonly top: number }> =>
  page.locator('.diffs-panel .empty-note').evaluate((line) => {
    const range = document.createRange()
    range.selectNodeContents(line)
    const { left, top } = range.getBoundingClientRect()
    return { left, top }
  })

test('switching Mine and Received leaves the empty note where it was', async ({ page }) => {
  await navItem(page, 'Diffs').click()
  const mine = await emptyWordsAt(page)
  await page.getByRole('button', { name: /^Received/ }).click()
  await expect(page.getByRole('button', { name: /^Received/ })).toHaveAttribute(
    'aria-pressed',
    'true'
  )
  const received = await emptyWordsAt(page)
  expect(Math.abs(received.top - mine.top)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(received.left - mine.left)).toBeLessThanOrEqual(0.5)
})

const emptyLibrary = test.extend({
  profileDir: async ({ isFreshInstall }, use) => {
    const dir = freshProfileDir({ isFreshInstall })
    writeFileSync(join(dir, 'settings.json'), JSON.stringify({ examplesSeeded: true }))
    await use(dir)
    rmSync(dir, { recursive: true, force: true })
  }
})

emptyLibrary('an empty Home says Empty, centred, and offers no tools', async ({ page }) => {
  const note = page.locator('.home .empty-note')
  await expect(note).toHaveText('Empty')
  await expect(page.locator('.home .tile')).toHaveCount(0)
  await expect(page.locator('.home .home-head')).toHaveCount(0)
  const offCentre = await page.locator('.home').evaluate((home) => {
    const line = home.querySelector('.empty-note')
    if (line === null) throw new Error('Home has no empty note')
    const range = document.createRange()
    range.selectNodeContents(line)
    const content = range.getBoundingClientRect()
    const box = home.getBoundingClientRect()
    return Math.abs(content.left + content.width / 2 - (box.left + box.width / 2))
  })
  expect(offCentre).toBeLessThanOrEqual(2)

  await page.locator('.usb-top input[type="search"]').fill('zzzz')
  await expect(page.locator('.home .home-empty')).toHaveText('Nothing matches that search.')
  await expect(note).toHaveCount(0)
})

test('screens for review', async ({ page }) => {
  const dir = process.env['SIDEBAR_SHOTS'] ?? ''
  test.skip(dir === '', 'manual review only')
  for (const name of ['Home', 'Diffs', 'Snippets', 'Tools']) {
    await navItem(page, name).click()
    await page.waitForTimeout(300)
    await page.locator('aside.saved').screenshot({ path: `${dir}/${name.toLowerCase()}.png` })
  }
})

test('Home lists a newly created snippet under Today', async ({ page }) => {
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await editor.getByPlaceholder('Snippet name…').fill('Fresh on Home')
  await editor.locator('.editor').click()
  await page.keyboard.type('body')
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(editor).toBeHidden()

  await navItem(page, 'Home').click()
  const today = page.locator('.home-block', { hasText: 'Recent' })
  await expect(today.locator('.home-day').first()).toHaveText('Today')
  await expect(today.locator('.home-row').first()).toContainText('Fresh on Home')
})

async function newSnippet(page: Page, name: string): Promise<void> {
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await editor.getByPlaceholder('Snippet name…').fill(name)
  await editor.locator('.editor').click()
  await page.keyboard.type('body')
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(editor).toBeHidden()
}

async function saveDiff(page: Page, name: string): Promise<void> {
  // A comparison starts in its own tab: Paste mode is off while a snippet is in front.
  await page.getByRole('button', { name: 'New comparison' }).click()
  await page.getByRole('button', { name: 'Paste mode' }).click()
  await page.getByPlaceholder('Paste or type the original text').fill('before')
  await page.getByPlaceholder('Paste or type the changed text').fill('after')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Save diff' })
  await dialog.getByLabel('Name', { exact: true }).fill(name)
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(dialog).toBeHidden()
}

const homeEntry = (page: Page, name: string): Locator =>
  page.locator('.home .home-item', { hasText: name })

async function deleteFromHome(page: Page, name: string, dialogName: string): Promise<void> {
  const entry = homeEntry(page, name)
  await entry.hover()
  await entry.getByRole('button', { name: `Delete ${name}` }).click()
  const confirm = page.getByRole('dialog', { name: dialogName })
  await confirm.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(confirm).toBeHidden()
}

test('Home deletes a recent snippet and a recent diff, each after confirming', async ({ page }) => {
  await newSnippet(page, 'Doomed note')
  await saveDiff(page, 'Doomed diff')
  await navItem(page, 'Home').click()

  await deleteFromHome(page, 'Doomed note', 'Delete snippet?')
  await expect(homeEntry(page, 'Doomed note')).toHaveCount(0)
  await deleteFromHome(page, 'Doomed diff', 'Delete saved diff?')
  await expect(homeEntry(page, 'Doomed diff')).toHaveCount(0)

  await navItem(page, 'Snippets').click()
  await expect(
    page.locator('.snippets-section .row', { hasText: 'Doomed note' }).first()
  ).toHaveCount(0)
  await navItem(page, 'Diffs').click()
  await expect(page.locator('li.diff', { hasText: 'Doomed diff' })).toHaveCount(0)
})

test('a pinned card on Home can be deleted, and a pinned tool cannot', async ({ page }) => {
  await newSnippet(page, 'Pinned note')
  await navItem(page, 'Snippets').click()
  const row = page.locator('.snippets-section .row', { hasText: 'Pinned note' }).first()
  await row.hover()
  await row.locator('.star').click()
  await navItem(page, 'Home').click()

  const pinned = page
    .locator('.home-block')
    .filter({ has: page.getByRole('heading', { name: 'Pinned', exact: true }) })
  await expect(pinned.locator('.home-item', { hasText: 'Pinned note' })).toBeVisible()
  const card = pinned.locator('.home-item', { hasText: 'Pinned note' })
  await card.hover()
  await card.getByRole('button', { name: 'Delete Pinned note' }).click()
  await page
    .getByRole('dialog', { name: 'Delete snippet?' })
    .getByRole('button', { name: 'Delete', exact: true })
    .click()
  await expect(page.locator('.home .home-item', { hasText: 'Pinned note' })).toHaveCount(0)

  await navItem(page, 'Tools').click()
  const regex = page.locator('.tt-cell', { hasText: 'Regex' })
  await regex.hover()
  await regex.locator('.tt-pin').click()
  await navItem(page, 'Home').click()
  const tool = pinned.locator('.home-item', { hasText: 'Regex' })
  await tool.hover()
  await expect(tool).toBeVisible()
  await expect(tool.getByRole('button', { name: /^Delete / })).toHaveCount(0)
})
