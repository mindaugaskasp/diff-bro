import type { Locator, Page } from '@playwright/test'
import { expect, showPanel, test } from '../../Support/fixtures.ts'

const dropdown = (page: Page): Locator => page.locator('.menubar .menu > .dropdown')
const groupRows = (page: Page): Locator => dropdown(page).locator(':scope > .submenu > .item')
const labelsOf = async (rows: Locator): Promise<string[]> =>
  (await rows.locator(':scope > span:first-child').allTextContents()).map((label) => label.trim())

async function menuToolNames(page: Page): Promise<string[]> {
  const names: string[] = []
  for (let place = 0; place < (await groupRows(page).count()); place++) {
    await groupRows(page).nth(place).hover()
    const leaves = dropdown(page).locator('.flyout .item')
    await expect(leaves.first()).toBeVisible()
    names.push(...(await labelsOf(leaves)))
  }
  return names
}

test('the Tools menu names each tool and each group as the Tools panel does', async ({ page }) => {
  test.skip(process.platform === 'darwin', 'macOS draws no in-window menu bar')
  await showPanel(page, 'tools')
  const tileNames = await page.locator('.tool-tiles .tt-name').allTextContents()
  const panelGroups = await page.locator('.tool-tiles .tt-head').allTextContents()

  await page.locator('.menubar').getByRole('button', { name: 'Tools', exact: true }).click()
  const menuGroups = await labelsOf(groupRows(page))
  const menuNames = await menuToolNames(page)
  await page.keyboard.press('Escape')

  expect(menuNames).toHaveLength(11)
  expect(menuNames.filter((name) => !tileNames.includes(name))).toEqual([])
  expect(menuGroups.map((group) => group.toLowerCase())).toEqual(
    panelGroups.map((group) => group.trim().toLowerCase())
  )
})
