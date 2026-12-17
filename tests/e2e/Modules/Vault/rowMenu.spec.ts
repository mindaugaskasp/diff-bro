import type { Locator, Page } from '@playwright/test'
import { enterPasteMode, expect, test } from '../../Support/fixtures.ts'

const menu = (page: Page): Locator => page.getByRole('menu', { name: 'Row actions' })

async function saveDiff(page: Page, name: string): Promise<Locator> {
  await enterPasteMode(page)
  await page.getByPlaceholder('Paste or type the original text').fill('before')
  await page.getByPlaceholder('Paste or type the changed text').fill('after')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Save diff' })
  await dialog.getByLabel('Name', { exact: true }).fill(name)
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()
  const row = page.locator('li.diff', { hasText: name })
  await expect(row).toBeVisible()
  return row
}

test('right-click lists a saved diff’s actions in words, Delete… apart and last', async ({
  page
}) => {
  const row = await saveDiff(page, 'Menu words')
  await row.click({ button: 'right' })
  await expect(menu(page).locator('.ctx-label')).toHaveText([
    'Favorite',
    'Share…',
    'Edit Tags…',
    'Export as Image…',
    'Show in Folder',
    'Delete…'
  ])
  await page.keyboard.press('Escape')
  await expect(menu(page)).toHaveCount(0)
})

test('Favorite stars the diff from the menu', async ({ page }) => {
  const row = await saveDiff(page, 'Menu star')
  await row.click({ button: 'right' })
  await menu(page).getByRole('menuitem', { name: 'Favorite' }).click()
  await expect(page.locator('li.diff.favorite', { hasText: 'Menu star' })).toBeVisible()
})

test('Delete… asks before it deletes, and the row itself has no Delete button', async ({
  page
}) => {
  const row = await saveDiff(page, 'Menu delete')
  await row.hover()
  await expect(row.getByRole('button', { name: 'Edit tags' })).toBeVisible()
  await expect(row.getByRole('button', { name: /^Delete|More actions/ })).toHaveCount(0)

  await row.click({ button: 'right' })
  await menu(page).getByRole('menuitem', { name: 'Delete…' }).click()
  const confirm = page.getByRole('dialog', { name: 'Delete saved diff?' })
  await expect(confirm).toBeVisible()
  await confirm.getByRole('button', { name: /^Delete/ }).click()
  await expect(row).toHaveCount(0)
})
