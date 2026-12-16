import type { Locator, Page } from '@playwright/test'
import { docActions, expect, openNewSnippet, showPanel, test } from '../../Support/fixtures.ts'
import { typeInEditor } from '../../Support/monaco.ts'

test.beforeEach(async ({ page }) => {
  await showPanel(page, 'snippets')
})

// Snippets and saved diffs share one tag registry, so a delete reaches both;
// only a launched app proves the sidebar afterwards.

async function saveTaggedDiff(...[page, name, tag]: [Page, string, string]): Promise<void> {
  // A comparison starts in its own tab: Paste mode is off while a snippet is in front.
  await page.getByRole('button', { name: 'New comparison' }).click()
  await page.getByRole('button', { name: 'Paste mode' }).click()
  await page.getByPlaceholder('Paste or type the original text').fill('{\n  "a": 1\n}')
  await page.getByPlaceholder('Paste or type the changed text').fill('{\n  "a": 2\n}')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Save diff' })
  await dialog.getByLabel('Name', { exact: true }).fill(name)
  await dialog.getByPlaceholder('add a tag…').fill(tag)
  await dialog.getByPlaceholder('add a tag…').press('Enter')
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('li.diff', { hasText: name })).toBeVisible()
}

async function saveTaggedSnippet(...[page, name, tag]: [Page, string, string]): Promise<void> {
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await editor.getByPlaceholder('Snippet name…').fill(name)
  await typeInEditor(editor, 'seeded body')
  await editor.getByPlaceholder('add a tag…').fill(tag)
  await editor.getByPlaceholder('add a tag…').press('Enter')
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('.snippets-section .row', { hasText: name }).first()).toBeVisible()
  await expect(editor).toBeHidden()
}

// A tag's section header in the tree opens its popover (#121).
const section = (page: Page, tag: string): Locator => page.locator(`.ts-head[data-path="${tag}"]`)
const openTagPopover = async (page: Page, tag: string): Promise<void> => {
  await section(page, tag).click({ button: 'right' })
  await expect(page.locator('.manage')).toBeVisible()
}

test('deleting a tag keeps its records by default', async ({ page }) => {
  await saveTaggedSnippet(page, 'E2E keep note', 'doomed')
  await saveTaggedDiff(page, 'E2E keep me', 'doomed')
  await openTagPopover(page, 'doomed')
  await page.getByRole('button', { name: 'Delete tag' }).click()

  const confirm = page.getByRole('dialog', { name: 'Delete tag?' })
  await expect(confirm).toBeVisible()
  // Counted before anything goes, across both stores.
  await expect(confirm).toContainText('1 snippet and 1 saved diff')
  await confirm.getByRole('button', { name: 'Delete', exact: true }).click()

  await showPanel(page, 'diffs')
  await expect(page.locator('li.diff', { hasText: 'E2E keep me' })).toBeVisible()
  await showPanel(page, 'snippets')
  await expect(
    page.locator('.snippets-section .row', { hasText: 'E2E keep note' }).first()
  ).toBeVisible()
  await expect(section(page, 'doomed')).toHaveCount(0)
})

test('the toggle takes the records with the tag, on both sides', async ({ page }) => {
  await saveTaggedSnippet(page, 'E2E doomed note', 'doomed')
  await saveTaggedDiff(page, 'E2E delete me', 'doomed')
  await openTagPopover(page, 'doomed')
  await page.getByRole('button', { name: 'Delete tag' }).click()

  const confirm = page.getByRole('dialog', { name: 'Delete tag?' })
  await confirm.getByRole('checkbox').check()
  await expect(confirm.getByRole('button', { name: /Delete tag and 2/ })).toBeVisible()
  await confirm.getByRole('button', { name: /Delete tag and 2/ }).click()

  await expect(page.locator('li.diff', { hasText: 'E2E delete me' })).toHaveCount(0)
  await expect(
    page.locator('.snippets-section .row', { hasText: 'E2E doomed note' }).first()
  ).toHaveCount(0)
  await expect(section(page, 'doomed')).toHaveCount(0)
})

// The bigger action must never be inherited from the last tag someone removed.
test('the toggle resets between one tag and the next', async ({ page }) => {
  await saveTaggedSnippet(page, 'E2E first', 'alpha')
  await saveTaggedSnippet(page, 'E2E second', 'beta')

  await openTagPopover(page, 'alpha')
  await page.getByRole('button', { name: 'Delete tag' }).click()
  let confirm = page.getByRole('dialog', { name: 'Delete tag?' })
  await confirm.getByRole('checkbox').check()
  await confirm.getByRole('button', { name: /Delete tag and 1/ }).click()
  await expect(
    page.locator('.snippets-section .row', { hasText: 'E2E first' }).first()
  ).toHaveCount(0)

  await openTagPopover(page, 'beta')
  await page.getByRole('button', { name: 'Delete tag' }).click()
  confirm = page.getByRole('dialog', { name: 'Delete tag?' })
  await expect(confirm.getByRole('checkbox')).not.toBeChecked()
  await confirm.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(
    page.locator('.snippets-section .row', { hasText: 'E2E second' }).first()
  ).toBeVisible()
})
