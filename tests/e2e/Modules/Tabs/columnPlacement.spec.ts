import type { Page } from '@playwright/test'
import { boxOf } from '../../Support/boxOf.ts'
import {
  enterPasteMode,
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  openMenu,
  openSettingsPage,
  saveSettings,
  test
} from '../../Support/fixtures.ts'
import { rmSync } from 'node:fs'

async function addComparison(page: Page, index: number): Promise<void> {
  if (index > 0) await openMenu(page, 'File', 'New Comparison')
  await enterPasteMode(page)
  await page.getByPlaceholder('Paste or type the original text').fill(`left ${String(index)}`)
  await page.getByPlaceholder('Paste or type the changed text').fill(`right ${String(index)}`)
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.locator('.diff-container')).toBeVisible()
}

async function placeTabs(page: Page, placement: string): Promise<void> {
  const dialog = await openSettingsPage(page, 'Appearance')
  await dialog.getByLabel('Tab placement').selectOption({ label: placement })
  await saveSettings(page)
}

test('the tabs stack in a column on the side picked, under a head level with the top bar', async ({
  page
}) => {
  await addComparison(page, 0)
  await addComparison(page, 1)
  await placeTabs(page, 'Right')

  const column = page.locator('.tab-column.right')
  await expect(column.locator('.tab')).toHaveCount(2)
  await expect(page.locator('.topbar .diff-tabs')).toHaveCount(0)
  await expect(page.locator('.topbar .open-tab-name')).toHaveText('left 1')
  const columnBox = await boxOf(column)
  const paneBox = await boxOf(page.locator('.pane'))
  const topBar = await boxOf(page.locator('.topbar'))
  const head = await boxOf(column.locator('.col-head'))
  expect(columnBox.x).toBeGreaterThanOrEqual(paneBox.x + paneBox.width - 1)
  expect(columnBox.x + columnBox.width).toBeCloseTo(await page.evaluate(() => innerWidth), 0)
  expect(head.y + head.height).toBeCloseTo(topBar.y + topBar.height, 0)

  await placeTabs(page, 'Left')
  const left = await boxOf(page.locator('.tab-column.left'))
  expect(left.x + left.width).toBeLessThanOrEqual((await boxOf(page.locator('.pane'))).x + 1)
})

test('Down and Up step through the column, and its menu says Above and Below', async ({ page }) => {
  await addComparison(page, 0)
  await addComparison(page, 1)
  await placeTabs(page, 'Right')
  const tabs = page.locator('.tab-column .tab')

  await tabs.nth(1).locator('.tab-open').focus()
  await page.keyboard.press('ArrowUp')
  await expect(tabs.nth(0)).toHaveAttribute('data-active', 'true')
  await expect(tabs.nth(0).locator('.tab-open')).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(tabs.nth(1)).toHaveAttribute('data-active', 'true')

  await tabs.nth(0).click({ button: 'right' })
  await expect(page.getByRole('menuitem', { name: 'Close Below' })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Close to the Right' })).toHaveCount(0)
})

test('the column is dragged wider within its limits, and is as wide at the next launch', async () => {
  const dir = freshProfileDir()
  try {
    let app = await launchApp(dir)
    let page = await firstReadyPage(app)
    await addComparison(page, 0)
    await placeTabs(page, 'Right')
    const column = page.locator('.tab-column')
    expect((await boxOf(column)).width).toBe(200)

    const grip = await boxOf(page.locator('.tab-grip'))
    await page.mouse.move(grip.x + grip.width / 2, 300)
    await page.mouse.down()
    await page.mouse.move(grip.x - 60, 300, { steps: 4 })
    await page.mouse.up()
    expect((await boxOf(column)).width).toBeCloseTo(264, -1)

    await page.mouse.move((await boxOf(page.locator('.tab-grip'))).x + 4, 300)
    await page.mouse.down()
    await page.mouse.move(200, 300, { steps: 4 })
    await page.mouse.up()
    expect((await boxOf(column)).width).toBe(360)
    await app.close()

    app = await launchApp(dir)
    page = await firstReadyPage(app)
    await expect(page.locator('.tab-column.right')).toBeVisible()
    expect((await boxOf(page.locator('.tab-column'))).width).toBe(360)

    await page.locator('.tab-grip').dblclick()
    expect((await boxOf(page.locator('.tab-column'))).width).toBe(200)
    await app.close()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('the tab column and the sidebar mark their resize edge the same way', async ({ page }) => {
  await addComparison(page, 0)
  await placeTabs(page, 'Right')
  const markOf = (selector: string): Promise<string[]> =>
    page.locator(selector).evaluate((grip) => {
      const mark = getComputedStyle(grip, '::after')
      const box = getComputedStyle(grip)
      return [mark.content, mark.width, mark.height, mark.backgroundColor, box.width, box.cursor]
    })
  const sidebar = await markOf('.usb-grip')
  expect(sidebar[0]).not.toBe('none')
  expect(sidebar).toEqual(await markOf('.tab-grip'))
})
