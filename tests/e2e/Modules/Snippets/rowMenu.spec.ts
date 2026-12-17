import type { Locator, Page } from '@playwright/test'
import { clipboardText } from '../../Support/clipboard.ts'
import { docActions, expect, markSecret, openNewSnippet, test } from '../../Support/fixtures.ts'
import { typeInEditor } from '../../Support/monaco.ts'

const BODY = 'SELECT 1 -- row menu'

const row = (page: Page, name: string): Locator =>
  page.locator('.snippets-section .row', { hasText: name }).first()
const menu = (page: Page): Locator => page.getByRole('menu', { name: 'Row actions' })

async function seedSnippet(page: Page, name: string): Promise<void> {
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await editor.getByPlaceholder('Snippet name…').fill(name)
  await typeInEditor(editor, BODY)
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(editor).toBeHidden()
}

async function openMenu(page: Page, name: string): Promise<Locator> {
  await row(page, name).click({ button: 'right' })
  await expect(menu(page)).toBeVisible()
  return menu(page)
}

test('right-click lists the row’s actions in words, Delete… apart and last', async ({ page }) => {
  await seedSnippet(page, 'Menu words')
  const opened = await openMenu(page, 'Menu words')
  const labels = await opened.locator('.ctx-label').allTextContents()
  expect(labels.slice(0, 2)).toEqual(['Copy', 'Favorite'])
  expect(labels).toContain('Export as File…')
  expect(labels.slice(-2)).toEqual(['Secret', 'Delete…'])
  await expect(opened.locator('.ctx-item svg').first()).toBeVisible()
  await expect(opened.locator('[data-color]')).toHaveCount(7)
  await page.keyboard.press('Escape')
  await expect(menu(page)).toHaveCount(0)
})

test('Copy puts the snippet on the clipboard', async ({ app, page }) => {
  await seedSnippet(page, 'Menu copy')
  const opened = await openMenu(page, 'Menu copy')
  await opened.getByRole('menuitem', { name: 'Copy' }).click()
  await expect(menu(page)).toHaveCount(0)
  await expect.poll(() => clipboardText(app)).toBe(BODY)
})

test('the keyboard reaches a new line and Enter takes it', async ({ page }) => {
  await seedSnippet(page, 'Menu keys')
  await openMenu(page, 'Menu keys')
  await page.keyboard.press('ArrowDown')
  await expect(menu(page).locator('.hot')).toHaveText('Favorite')
  await page.keyboard.press('Enter')
  await expect(menu(page)).toHaveCount(0)
  await expect(row(page, 'Menu keys')).toHaveClass(/favorite/)
})

test('Delete… asks before it deletes, and the row itself has no Delete or folder button', async ({
  page
}) => {
  await seedSnippet(page, 'Menu delete')
  const target = row(page, 'Menu delete')
  await target.hover()
  await expect(target.getByRole('button', { name: 'Copy to clipboard' })).toBeVisible()
  await expect(target.getByRole('button', { name: /^Delete|Show in folder/ })).toHaveCount(0)

  const opened = await openMenu(page, 'Menu delete')
  await opened.getByRole('menuitem', { name: 'Delete…' }).click()
  const confirm = page.getByRole('dialog', { name: 'Delete snippet?' })
  await expect(confirm).toBeVisible()
  await confirm.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(target).toHaveCount(0)
})

test('Show in folder is one line of the panel’s menu', async ({ page }) => {
  await seedSnippet(page, 'Menu folder')
  await page.getByRole('button', { name: 'Snippet library actions' }).click()
  await expect(page.getByRole('menuitem', { name: 'Show in folder' })).toBeVisible()
  await page.keyboard.press('Escape')
})

test('a secret snippet can be copied from the menu, and cannot leave as a file', async ({
  app,
  page
}) => {
  await seedSnippet(page, 'Menu secret')
  await markSecret(page, 'Menu secret')
  const opened = await openMenu(page, 'Menu secret')
  await expect(opened.getByRole('menuitem', { name: 'Export as File…' })).toBeDisabled()
  await opened.getByRole('menuitem', { name: 'Copy' }).click()
  await expect.poll(() => clipboardText(app)).toBe(BODY)
})
