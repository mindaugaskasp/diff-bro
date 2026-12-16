import type { Locator, Page } from '@playwright/test'
import { clickAppMenuItem, expect, pickTag, showPanel, test } from '../../Support/fixtures.ts'
import { boxOf } from '../../Support/boxOf.ts'

// Each tab holds its own comparison and only the one on screen owns a Monaco editor.

async function compare(page: Page, left: string, right: string): Promise<void> {
  await page.getByRole('button', { name: 'Paste mode' }).click()
  await page.getByPlaceholder('Paste or type the original text').fill(left)
  await page.getByPlaceholder('Paste or type the changed text').fill(right)
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.locator('.diff-container')).toBeVisible()
}

const tabBar = (page: Page): Locator => page.locator('.diff-tabs')
// Tab labels carry the pasted text's first line too, so scope to the editor.
const inDiff = (page: Page, text: string): Locator =>
  page.locator('.diff-container').getByText(text)
// The sidebar names the same action, so the region says which one is meant.
const addTab = (page: Page): Locator =>
  page.locator('.diff-tabs').getByRole('button', { name: 'New comparison', exact: true })
const tabs = (page: Page): Locator => page.locator('.diff-tabs .tab')

// An inactive tab's × shows on hover; park the pointer so the hover is a real arrival.
async function clickClose(page: Page, index = 0): Promise<void> {
  await page.mouse.move(0, 0)
  await tabs(page).nth(index).hover()
  await tabs(page)
    .nth(index)
    .getByRole('button', { name: /^Close/ })
    .click()
}

async function closeControl(page: Page, index = 0): Promise<Locator> {
  await page.mouse.move(0, 0)
  await tabs(page).nth(index).hover()
  return tabs(page)
    .nth(index)
    .getByRole('button', { name: /^Close/ })
}

test('the bar is there from the start, so a second comparison is reachable', async ({ page }) => {
  await compare(page, 'alpha', 'beta')
  await expect(tabBar(page)).toBeVisible()
  await expect(tabs(page)).toHaveCount(1)

  await addTab(page).click()
  await expect(tabs(page)).toHaveCount(2)
  await compare(page, 'gamma', 'delta')
  await expect(tabs(page)).toHaveCount(2)
})

test('each tab keeps its own comparison, and switching swaps it', async ({ page }) => {
  await compare(page, 'first-left', 'first-right')
  await addTab(page).click()
  await compare(page, 'second-left', 'second-right')
  await expect(inDiff(page, 'second-left').first()).toBeVisible()

  await tabs(page).first().click()
  await expect(inDiff(page, 'first-left').first()).toBeVisible()
  await expect(inDiff(page, 'second-left')).toHaveCount(0)

  await tabs(page).nth(1).click()
  await expect(inDiff(page, 'second-left').first()).toBeVisible()
})

// The memory bound the whole snapshot-swap design exists to guarantee.
test('only the visible tab owns a Monaco editor', async ({ page }) => {
  await compare(page, 'one', 'ONE')
  const more: readonly (readonly [string, string])[] = [
    ['two', 'TWO'],
    ['three', 'THREE']
  ]
  for (const [left, right] of more) {
    await addTab(page).click()
    await compare(page, left, right)
  }
  await expect(tabs(page)).toHaveCount(3)
  expect(await page.locator('.monaco-diff-editor').count()).toBe(1)

  await tabs(page).first().click()
  await expect(inDiff(page, 'one').first()).toBeVisible()
  expect(await page.locator('.monaco-diff-editor').count()).toBe(1)
})

test('an unsaved tab confirms before it closes, and a kept one survives', async ({ page }) => {
  await compare(page, 'precious', 'PRECIOUS')
  await addTab(page).click()
  await compare(page, 'throwaway', 'THROWAWAY')

  await page.mouse.move(0, 0)
  await tabs(page).first().hover()
  await clickClose(page)
  const dialog = page.getByRole('dialog', { name: 'Close comparison?' })
  await expect(dialog).toBeVisible()

  await dialog.getByRole('button', { name: 'Keep it open' }).click()
  await expect(tabs(page)).toHaveCount(2)

  await clickClose(page)
  await page
    .getByRole('dialog', { name: 'Close comparison?' })
    .getByRole('button', { name: 'Close it' })
    .click()
  await expect(tabs(page)).toHaveCount(1)
  await expect(inDiff(page, 'throwaway').first()).toBeVisible()
})

test('closing the last comparison empties it rather than the window', async ({ page }) => {
  await compare(page, 'only', 'ONLY')
  await expect(await closeControl(page, 0)).toHaveCount(1)

  await clickClose(page)
  await page
    .getByRole('dialog', { name: 'Close comparison?' })
    .getByRole('button', { name: 'Close it' })
    .click()
  await expect(tabs(page)).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'What are you comparing?' })).toBeVisible()
})

test('a saved diff is focused rather than opened twice', async ({ page }) => {
  await compare(page, 'saved-left', 'saved-right')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const save = page.getByRole('dialog', { name: 'Save diff' })
  await save.getByLabel('Name', { exact: true }).fill('Tabbed diff')
  await save.getByRole('button', { name: 'Save', exact: true }).click()

  await addTab(page).click()
  await compare(page, 'other', 'OTHER')
  await expect(tabs(page)).toHaveCount(2)

  // Saving linked the first tab to the entry, so the sidebar focuses it rather than stacking a copy.
  const row = page.locator('li.diff', { hasText: 'Tabbed diff' })
  await row.locator('.stack').click()
  await expect(tabs(page)).toHaveCount(2)
  await expect(inDiff(page, 'saved-left').first()).toBeVisible()

  await tabs(page).nth(1).click()
  await row.locator('.stack').click()
  await expect(tabs(page)).toHaveCount(2)
  await expect(inDiff(page, 'saved-left').first()).toBeVisible()
})

test('a tab does not resize when the pointer enters it', async ({ page }) => {
  await compare(page, 'alpha', 'beta')
  await addTab(page).click()
  await compare(page, 'gamma', 'delta')

  const first = tabs(page).first()
  await page.mouse.move(0, 0)
  const before = await boxOf(first)

  await first.hover()
  await expect(first.getByRole('button', { name: /^Close/ })).toBeVisible()
  const during = await boxOf(first)

  expect(during.width).toBe(before.width)
  expect(during.x).toBe(before.x)

  const neighbour = await boxOf(tabs(page).nth(1))
  await page.mouse.move(0, 0)
  expect((await boxOf(tabs(page).nth(1))).x).toBe(neighbour.x)
})

// A tab is the one place a comparison already has a name, saved or not.
test('double-clicking a tab renames it', async ({ page }) => {
  await compare(page, 'alpha', 'beta')
  const tab = tabs(page).first()

  await tab.locator('.tab-open').dblclick()
  const box = page.locator('.diff-tabs .tab-rename')
  await expect(box).toBeVisible()
  await box.fill('prod vs staging')
  await box.press('Enter')

  await expect(tab).toContainText('prod vs staging')
  await expect(page.locator('.diff-tabs .tab-rename')).toHaveCount(0)
})

test('escape abandons a rename without changing the name', async ({ page }) => {
  await compare(page, 'alpha', 'beta')
  const tab = tabs(page).first()
  const before = (await tab.innerText()).trim()

  await tab.locator('.tab-open').dblclick()
  await page.locator('.diff-tabs .tab-rename').fill('discard me')
  await page.locator('.diff-tabs .tab-rename').press('Escape')

  await expect(page.locator('.diff-tabs .tab-rename')).toHaveCount(0)
  expect((await tab.innerText()).trim()).toBe(before)
})

test('a renamed tab keeps its name across a switch', async ({ page }) => {
  await compare(page, 'alpha', 'beta')
  await tabs(page).first().locator('.tab-open').dblclick()
  await page.locator('.diff-tabs .tab-rename').fill('the important one')
  await page.locator('.diff-tabs .tab-rename').press('Enter')

  await addTab(page).click()
  await compare(page, 'gamma', 'delta')
  await tabs(page).first().click()
  await expect(tabs(page).first()).toContainText('the important one')
})

test('the name you gave a tab is the name the save dialog offers', async ({ page }) => {
  await compare(page, 'alpha', 'beta')
  await tabs(page).first().locator('.tab-open').dblclick()
  await page.locator('.diff-tabs .tab-rename').fill('release candidate')
  await page.locator('.diff-tabs .tab-rename').press('Enter')

  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Save diff' })
  await expect(dialog.getByLabel('Name', { exact: true })).toHaveValue('release candidate')

  await dialog.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('li.diff', { hasText: 'release candidate' })).toBeVisible()
})

// A tab and the saved diff it holds are one comparison, so they share a name both ways.
test('reopening a saved diff restores its name into the tab', async ({ page }) => {
  await compare(page, 'alpha', 'beta')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Save diff' })
  await dialog.getByLabel('Name', { exact: true }).fill('Nightly config')
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()

  await expect(tabs(page).first()).toContainText('Nightly config')

  await addTab(page).click()
  await compare(page, 'gamma', 'delta')
  await page.locator('li.diff', { hasText: 'Nightly config' }).locator('.stack').click()
  await expect(tabs(page).first()).toContainText('Nightly config')
})

test('renaming a saved diff’s tab renames it in the sidebar', async ({ page }) => {
  await compare(page, 'alpha', 'beta')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Save diff' })
  await dialog.getByLabel('Name', { exact: true }).fill('First name')
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('li.diff', { hasText: 'First name' })).toBeVisible()

  await tabs(page).first().locator('.tab-open').dblclick()
  await page.locator('.diff-tabs .tab-rename').fill('Second name')
  await page.locator('.diff-tabs .tab-rename').press('Enter')

  await expect(page.locator('li.diff', { hasText: 'Second name' })).toBeVisible()
  await expect(page.locator('li.diff', { hasText: 'First name' })).toHaveCount(0)
})

// A lone tab has the start surface to fall back to, so it closes like any other.
test('a single tab carries a close control', async ({ page }) => {
  await compare(page, 'alpha', 'beta')
  await expect(tabs(page)).toHaveCount(1)
  await expect(await closeControl(page, 0)).toHaveCount(1)
})

// The name belonged to the comparison, so emptying the tab must take it too.
test('closing back to one tab does not leave the old name behind', async ({ page }) => {
  await compare(page, 'alpha', 'beta')
  await tabs(page).first().locator('.tab-open').dblclick()
  await page.locator('.diff-tabs .tab-rename').fill('the old one')
  await page.locator('.diff-tabs .tab-rename').press('Enter')

  await clickClose(page, 0)
  await page
    .getByRole('dialog', { name: 'Close comparison?' })
    .getByRole('button', { name: 'Close it' })
    .click()
  await expect(tabs(page)).toHaveCount(0)

  await compare(page, 'gamma', 'delta')
  await expect(tabs(page)).toHaveCount(1)
  await expect(tabs(page).first()).not.toContainText('the old one')
})

test('the Saved diffs + opens a paste comparison on the start surface', async ({ page }) => {
  await showPanel(page, 'diffs')
  // The empty state carries a button for the same action, so scope to the header.
  const add = page
    .locator('.sidebar-section[data-section="saved"]')
    .locator('.actions-slot')
    .getByRole('button', { name: 'New comparison' })
  await add.click()
  await expect(page.getByPlaceholder('Paste or type the original text')).toBeVisible()
  await page.getByPlaceholder('Paste or type the original text').fill('typed')
  await expect(tabs(page)).toHaveCount(1)
})

// A tag scope (#121) keeps the diffs carrying that tag; picking it again takes it off.
test('a tag scope keeps the diffs that carry it', async ({ page }) => {
  const save = async (name: string, tagNames: readonly string[]): Promise<void> => {
    await compare(page, `left-${name}`, `right-${name}`)
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: 'Save diff' })
    await dialog.getByLabel('Name', { exact: true }).fill(name)
    for (const tagName of tagNames) {
      await dialog.getByPlaceholder('add a tag…').fill(tagName)
      await dialog.getByPlaceholder('add a tag…').press('Enter')
    }
    await dialog.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.locator('li.diff', { hasText: name }).first()).toBeVisible()
    await addTab(page).click()
  }
  await save('Both tags', ['alpha', 'beta'])
  await save('Only alpha', ['alpha'])

  await pickTag(page, 'beta')
  await expect(page.locator('li.diff')).toHaveCount(1)
  await expect(page.locator('li.diff', { hasText: 'Both tags' })).toBeVisible()

  await pickTag(page, 'alpha')
  await expect(page.locator('li.diff')).toHaveCount(2)

  await pickTag(page, 'alpha')
  await expect(page.locator('.usb-top .scope-chip')).toHaveCount(0)
})

// The active tab's snapshot refreshes only on a switch, so asking it let the × discard work silently.
test('the × on the ACTIVE tab confirms before discarding its work', async ({ page }) => {
  await compare(page, 'first-left', 'first-right')
  await addTab(page).click()
  await compare(page, 'precious', 'PRECIOUS')

  await clickClose(page, 1)
  const dialog = page.getByRole('dialog', { name: 'Close comparison?' })
  await expect(dialog).toBeVisible()

  await dialog.getByRole('button', { name: 'Keep it open' }).click()
  await expect(tabs(page)).toHaveCount(2)
  await expect(inDiff(page, 'precious').first()).toBeVisible()
})

// The unsaved marker read the same stale snapshot, wrong both ways on the tab on screen.
test('the unsaved marker follows the comparison on screen', async ({ app, page }) => {
  const dot = (): Locator => tabs(page).first().locator('.dirty')
  // A blank tab holds nothing to lose.
  await expect(dot()).toHaveCount(0)

  await compare(page, 'alpha', 'beta')
  await expect(dot()).toHaveCount(1)

  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const save = page.getByRole('dialog', { name: 'Save diff' })
  await save.getByLabel('Name', { exact: true }).fill('Marked diff')
  await save.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('li.diff', { hasText: 'Marked diff' })).toBeVisible()
  await expect(dot()).toHaveCount(0)

  await clickAppMenuItem(app, 'Swap Sides')
  await expect(dot()).toHaveCount(1)
})

test('the close confirmation calls a renamed tab by its name', async ({ page }) => {
  await compare(page, 'alpha', 'beta')
  await tabs(page).first().locator('.tab-open').dblclick()
  await page.locator('.diff-tabs .tab-rename').fill('prod vs staging')
  await page.locator('.diff-tabs .tab-rename').press('Enter')

  await addTab(page).click()
  await clickClose(page, 0)
  await expect(page.getByRole('dialog', { name: 'Close comparison?' })).toContainText(
    'prod vs staging'
  )
})

// The label watcher once listed pasteLeft but not pasteRight.
test('a tab retitles from either paste pane', async ({ page }) => {
  await page.getByRole('button', { name: 'Paste mode' }).click()
  await expect(tabs(page)).toHaveCount(0)

  await page.getByPlaceholder('Paste or type the changed text').fill('right-hand side only')
  await expect(tabs(page).first()).toContainText('Pasted text')
})

// A second save of an unchanged comparison only added a duplicate row.
test('a comparison cannot be saved twice into two rows', async ({ app, page }) => {
  await compare(page, 'alpha', 'beta')
  const save = page.getByRole('button', { name: 'Save', exact: true })
  await expect(save).toBeEnabled()

  await save.click()
  const dialog = page.getByRole('dialog', { name: 'Save diff' })
  await dialog.getByLabel('Name', { exact: true }).fill('Only once')
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('li.diff', { hasText: 'Only once' })).toBeVisible()

  await expect(save).toBeDisabled()

  // An edit offers the save again, and it rewrites the diff it came from.
  await clickAppMenuItem(app, 'Swap Sides')
  await expect(save).toBeEnabled()
  await save.click()
  const update = page.getByRole('dialog', { name: 'Update diff' })
  await expect(update.getByLabel('Name', { exact: true })).toHaveValue('Only once')
  await update.getByRole('button', { name: 'Update', exact: true }).click()

  await expect(page.locator('li.diff')).toHaveCount(1)
  await expect(save).toBeDisabled()
})
