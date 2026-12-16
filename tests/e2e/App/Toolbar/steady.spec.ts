import type { Page } from '@playwright/test'
import { docActions, editInPlace, expect, openNewSnippet, test } from '../../Support/fixtures.ts'
import { boxOf } from '../../Support/boxOf.ts'
import { typeInEditor } from '../../Support/monaco.ts'

// #233: a button that appears or goes pushes its right-aligned neighbours, and
// a tab that grows pushes the tabs after it. Measured, not screenshotted.
async function saveSnippet(page: Page, name: string, body: string): Promise<void> {
  await openNewSnippet(page)
  const doc = page.getByRole('region', { name: 'New snippet' })
  await doc.getByPlaceholder('Snippet name…').fill(name)
  await typeInEditor(doc, body)
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(doc).toBeHidden()
}

const xOf = async (page: Page, name: string): Promise<number> =>
  Math.round((await boxOf(docActions(page).getByRole('button', { name, exact: true }))).x)

const openTab = (page: Page, name: string): Promise<void> =>
  page.locator('.diff-tabs .tab-open', { hasText: name }).first().click()

test('the snippet toolbar keeps its buttons in place, with or without history', async ({
  page
}) => {
  await saveSnippet(page, 'Plain one', 'echo one')
  await saveSnippet(page, 'Edited one', 'echo two')
  await editInPlace(page)
  await page.keyboard.type(' again')
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(docActions(page).getByRole('button', { name: 'History', exact: true })).toBeEnabled()
  const withHistory = await xOf(page, 'Copy')

  await openTab(page, 'Plain one')
  await expect(
    docActions(page).getByRole('button', { name: 'History', exact: true })
  ).toBeDisabled()
  expect(await xOf(page, 'Copy')).toBe(withHistory)

  await openNewSnippet(page)
  expect(await xOf(page, 'Copy')).toBe(withHistory)
})

test('an unsaved change does not widen its tab', async ({ page }) => {
  await saveSnippet(page, 'First', 'echo one')
  const tab = page.locator('.diff-tabs .tab.active')
  const before = Math.round((await boxOf(tab)).width)
  await editInPlace(page)
  await page.keyboard.type(' more')
  await expect(page.locator('.diff-tabs .tab.active .dirty')).toBeAttached()
  expect(Math.round((await boxOf(tab)).width)).toBe(before)
})
