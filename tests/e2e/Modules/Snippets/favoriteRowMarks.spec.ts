import type { Locator, Page } from '@playwright/test'
import { docActions, expect, openNewSnippet, showPanel, test } from '../../Support/fixtures.ts'
import { typeInEditor } from '../../Support/monaco.ts'

test.beforeEach(async ({ page }) => {
  await showPanel(page, 'snippets')
})

// A starred snippet once looked identical to an unstarred one and nothing failed.

const restingStar = (row: Locator): Promise<{ isShown: boolean; color: string }> =>
  row.locator('.star').evaluate((star) => {
    const style = getComputedStyle(star)
    return { isShown: style.display !== 'none', color: style.color }
  })

async function addSnippet(page: Page, name: string): Promise<void> {
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await editor.getByPlaceholder('Snippet name…').fill(name)
  await typeInEditor(editor, 'body text')
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(editor).toBeHidden()
}

test('a starred snippet row keeps its star at rest, in the ink a pinned tool uses', async ({
  page
}) => {
  await addSnippet(page, 'E2E favourite target')
  const row = page.locator('.snippets-section .row').filter({ hasText: 'E2E favourite target' })

  await page.mouse.move(0, 0)
  expect((await restingStar(row)).isShown, 'an unstarred row shows no star at rest').toBe(false)

  await row.hover()
  await row.locator('.star').click()
  await page.mouse.move(0, 0)
  const starred = await restingStar(row)
  expect(starred.isShown, 'a starred row keeps its star at rest').toBe(true)

  await showPanel(page, 'tools')
  const tool = page.locator('.tt-cell').first()
  await tool.hover()
  await tool.locator('.tt-pin').click()
  await page.mouse.move(0, 0)
  const pin = await tool.locator('.tt-pin').evaluate((pinned) => getComputedStyle(pinned).color)
  expect(starred.color).toBe(pin)
})
