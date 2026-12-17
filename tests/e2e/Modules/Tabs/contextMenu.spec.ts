import type { Locator, Page } from '@playwright/test'
import { enterPasteMode, expect, showPanel, test } from '../../Support/fixtures.ts'

// The part that matters: one discard prompt for a close that takes several tabs.

const tabs = (page: Page): Locator => page.locator('.diff-tabs .tab')
const menu = (page: Page): Locator => page.getByRole('menu', { name: 'Tab actions' })
const menuEntry = (page: Page, name: string): Locator =>
  menu(page).getByRole('menuitem', { name, exact: true })

// Saved as they are made, so the strip fills without leaving unsaved work behind.
async function savedTabs(page: Page, count: number): Promise<void> {
  for (let i = 0; i < count; i++) {
    if (i > 0) {
      await page.locator('.diff-tabs').getByRole('button', { name: 'New comparison' }).click()
    }
    await enterPasteMode(page)
    await page.getByPlaceholder('Paste or type the original text').fill(`left ${String(i)}`)
    await page.getByPlaceholder('Paste or type the changed text').fill(`right ${String(i)}`)
    await page.getByRole('button', { name: 'Compare', exact: true }).click()
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: 'Save diff' })
    await dialog.getByLabel('Name', { exact: true }).fill(`tab ${String(i)}`)
    await dialog.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.locator('li.diff', { hasText: `tab ${String(i)}` })).toBeVisible()
  }
  await expect(tabs(page)).toHaveCount(count)
}

const openMenuOn = async (page: Page, index: number): Promise<void> => {
  await tabs(page).nth(index).click({ button: 'right' })
  await expect(menu(page)).toBeVisible()
}

test('right-clicking a tab opens the menu, and Escape dismisses it', async ({ page }) => {
  await savedTabs(page, 2)
  await openMenuOn(page, 0)
  await expect(menuEntry(page, 'Close')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(menu(page)).toBeHidden()
  await expect(tabs(page)).toHaveCount(2)
})

// Disabled rather than missing, so the same click means the same thing on every tab.
test('every action is always listed, and the ones that would do nothing are disabled', async ({
  page
}) => {
  await savedTabs(page, 3)

  await openMenuOn(page, 0)
  await expect(menu(page).getByRole('menuitem')).toHaveCount(5)
  await expect(menuEntry(page, 'Close to the Left')).toBeDisabled()
  await expect(menuEntry(page, 'Close to the Right')).toBeEnabled()
  await page.keyboard.press('Escape')

  await openMenuOn(page, 2)
  await expect(menuEntry(page, 'Close to the Left')).toBeEnabled()
  await expect(menuEntry(page, 'Close to the Right')).toBeDisabled()
})

test('closes everything to the right of the tab it was opened on', async ({ page }) => {
  await savedTabs(page, 4)
  await openMenuOn(page, 1)
  await menuEntry(page, 'Close to the Right').click()
  await expect(tabs(page)).toHaveCount(2)
  await expect(tabs(page).nth(0)).toContainText('tab 0')
  await expect(tabs(page).nth(1)).toContainText('tab 1')
})

test('closes everything to the left, keeping the tab it was opened on', async ({ page }) => {
  await savedTabs(page, 4)
  await openMenuOn(page, 2)
  await menuEntry(page, 'Close to the Left').click()
  await expect(tabs(page)).toHaveCount(2)
  await expect(tabs(page).nth(0)).toContainText('tab 2')
})

test('Close Others leaves the anchor, and it is the one on screen', async ({ page }) => {
  await savedTabs(page, 4)
  await openMenuOn(page, 1)
  await menuEntry(page, 'Close Others').click()
  await expect(tabs(page)).toHaveCount(1)
  await expect(tabs(page).nth(0)).toContainText('tab 1')
  await expect(tabs(page).nth(0)).toHaveClass(/active/)
})

test('Close All returns to the start surface, not an empty window', async ({ page }) => {
  await savedTabs(page, 3)
  await openMenuOn(page, 0)
  await menuEntry(page, 'Close All').click()
  await expect(tabs(page)).toHaveCount(0)
  await expect(page.locator('.diff-tabs')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'What are you comparing?' })).toBeVisible()
})

// The discard dialog names ONE comparison, so a bulk close once stacked one per tab.
test('a bulk close over unsaved work asks once, and counts', async ({ page }) => {
  await savedTabs(page, 1)
  for (const text of ['first', 'second']) {
    await page.locator('.diff-tabs').getByRole('button', { name: 'New comparison' }).click()
    await enterPasteMode(page)
    await page.getByPlaceholder('Paste or type the original text').fill(text)
    await page.getByPlaceholder('Paste or type the changed text').fill(`${text} changed`)
    await page.getByRole('button', { name: 'Compare', exact: true }).click()
  }
  await expect(tabs(page)).toHaveCount(3)

  await openMenuOn(page, 0)
  await menuEntry(page, 'Close to the Right').click()

  const dialog = page.getByRole('dialog', { name: 'Close comparisons?' })
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText('2')
  await expect(page.getByRole('dialog')).toHaveCount(1)

  await dialog.getByRole('button', { name: 'Keep them open' }).click()
  await expect(tabs(page)).toHaveCount(3)

  await openMenuOn(page, 0)
  await menuEntry(page, 'Close to the Right').click()
  await page
    .getByRole('dialog', { name: 'Close comparisons?' })
    .getByRole('button', { name: 'Close them' })
    .click()
  await expect(tabs(page)).toHaveCount(1)
})

test('a close that takes no unsaved work does not ask at all', async ({ page }) => {
  await savedTabs(page, 3)
  await openMenuOn(page, 0)
  await menuEntry(page, 'Close to the Right').click()
  await expect(tabs(page)).toHaveCount(1)
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

const inkOf = (entry: Locator): Promise<[colour: string, weight: string]> =>
  entry.evaluate((element): [string, string] => {
    const style = getComputedStyle(element)
    return [style.color, style.fontWeight]
  })

test('Close All is drawn as the row menu draws Delete…', async ({ page }) => {
  await savedTabs(page, 2)
  await openMenuOn(page, 0)
  const closeAll = await inkOf(menuEntry(page, 'Close All'))
  const plain = await inkOf(menuEntry(page, 'Close'))
  await page.keyboard.press('Escape')

  await showPanel(page, 'diffs')
  await page.locator('li.diff', { hasText: 'tab 0' }).click({ button: 'right' })
  const remove = page.locator('.rcm').getByRole('menuitem', { name: 'Delete…' })
  await expect(remove).toBeVisible()
  expect(closeAll).toEqual(await inkOf(remove))
  expect(closeAll[1]).toBe(plain[1])
  expect(closeAll[0]).not.toBe(plain[0])
})

// Shift+F10 is the platform's "open the context menu here".
test('the menu opens from the keyboard and runs the highlighted item', async ({ page }) => {
  await savedTabs(page, 3)
  await tabs(page).nth(0).getByRole('tab').focus()
  await page.keyboard.press('Shift+F10')
  await expect(menu(page)).toBeVisible()

  // The first item is pre-selected; arrow past Close Others to Close to the Right.
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(menu(page)).toBeHidden()
  await expect(tabs(page)).toHaveCount(1)
})

test('the menu stays inside the window when opened on the last tab', async ({ page }) => {
  await savedTabs(page, 3)
  const box = await tabs(page).nth(2).boundingBox()
  if (box === null) throw new Error('the last tab is not on screen')
  await page.mouse.click(box.x + box.width - 2, box.y + box.height - 2, { button: 'right' })
  await expect(menu(page)).toBeVisible()

  const isInside = await page.evaluate(() => {
    const shown = document.querySelector('[role="menu"]')
    if (shown === null) throw new Error('no menu on screen')
    const rect = shown.getBoundingClientRect()
    return rect.right <= window.innerWidth && rect.bottom <= window.innerHeight && rect.left >= 0
  })
  expect(isInside).toBe(true)
})
