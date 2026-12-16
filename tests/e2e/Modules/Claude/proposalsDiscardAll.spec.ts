import type { Locator, Page } from '@playwright/test'
import { inStores } from '../../Support/dialogOpeners.ts'
import { expect, showPanel, test } from '../../Support/fixtures.ts'
import { boxOf } from '../../Support/boxOf.ts'

// #287. Seeded through the store: the MCP round trip is mcp.spec's subject.
const seed = (page: Page, count: number): Promise<unknown> =>
  inStores(
    page,
    `st('claude').inbox = Array.from({ length: a }, (_, i) => ({
      id: 'p' + i,
      kind: 'snippet',
      name: 'Proposal ' + (i + 1),
      tags: []
    }))`,
    count
  )

const group = (page: Page): Locator => page.locator('.proposals')
const discardAll = (page: Page): Locator =>
  group(page).getByRole('button', { name: 'Discard all', exact: true })
const dialog = (page: Page): Locator => page.getByRole('dialog', { name: 'Discard all proposals?' })

test.beforeEach(async ({ page }) => {
  await showPanel(page, 'snippets')
})

test('the header counts in a chip, and nothing in it overlaps at the default width', async ({
  page
}) => {
  await seed(page, 4)
  const head = group(page).locator('.pg-head')
  await expect(head.locator('.count-chip')).toHaveText('4')
  const title = await boxOf(head.locator('.pg-title'))
  const chip = await boxOf(head.locator('.count-chip'))
  const button = await boxOf(discardAll(page))
  const select = await boxOf(head.getByRole('button', { name: 'Select', exact: true }))
  const headBox = await boxOf(head)
  expect(title.x + title.width).toBeLessThanOrEqual(chip.x)
  expect(chip.x + chip.width).toBeLessThanOrEqual(button.x)
  expect(button.x + button.width).toBeLessThanOrEqual(select.x)
  expect(select.x + select.width).toBeLessThanOrEqual(headBox.x + headBox.width)
})

test('Discard all asks first, and Cancel keeps every proposal', async ({ page }) => {
  await seed(page, 3)
  await discardAll(page).click()
  await expect(dialog(page)).toContainText('3 proposals from Claude will be discarded.')
  await dialog(page).getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(dialog(page)).toHaveCount(0)
  await expect(group(page).locator('.pg-row')).toHaveCount(3)
})

test('confirming clears the list, and Undo brings it back', async ({ page }) => {
  await seed(page, 3)
  await discardAll(page).click()
  await dialog(page).getByRole('button', { name: 'Discard all', exact: true }).click()
  await expect(group(page)).toHaveCount(0)
  const notice = page.locator('.proposal-undo')
  await expect(notice).toContainText('Discarded 3 proposals')

  await notice.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(group(page).locator('.pg-row')).toHaveCount(3)
})

test('one proposal has no Discard all, and neither does selection mode', async ({ page }) => {
  await seed(page, 1)
  await expect(group(page).locator('.pg-row')).toHaveCount(1)
  await expect(discardAll(page)).toHaveCount(0)

  await seed(page, 3)
  await expect(discardAll(page)).toBeVisible()
  await group(page).getByRole('button', { name: 'Select', exact: true }).click()
  await expect(discardAll(page)).toHaveCount(0)
})
