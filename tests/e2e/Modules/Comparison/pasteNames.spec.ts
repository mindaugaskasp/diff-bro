import type { Locator, Page } from '@playwright/test'
import { expect, test } from '../../Support/fixtures.ts'

// A pasted side has no filename; a name given here has to reach the pane
// labels, the tab and a saved diff.

// The sidebar offers the same action, so the region says which + is meant.
const addTab = (page: Page): Locator =>
  page.locator('.diff-tabs').getByRole('button', { name: 'New comparison', exact: true })

interface NamedPaste {
  readonly left: string
  readonly right: string
  readonly leftName?: string
  readonly rightName?: string
}

async function pasteNamed(
  page: Page,
  { left, right, leftName, rightName }: NamedPaste
): Promise<void> {
  await page.getByRole('button', { name: 'Paste mode' }).click()
  await page.getByPlaceholder('Paste or type the original text').fill(left)
  await page.getByPlaceholder('Paste or type the changed text').fill(right)
  const names = page.getByPlaceholder('Name this side…')
  if (leftName !== undefined) await names.nth(0).fill(leftName)
  if (rightName !== undefined) await names.nth(1).fill(rightName)
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
}

test('a named side is what the comparison is labelled with', async ({ page }) => {
  await pasteNamed(page, {
    left: 'a',
    right: 'b',
    leftName: 'prod config',
    rightName: 'staging config'
  })

  await expect(page.locator('.pane-labels')).toContainText('prod config')
  await expect(page.locator('.pane-labels')).toContainText('staging config')
  await expect(page.locator('.pane-labels')).not.toContainText('(pasted)')

  await expect(page.locator('.diff-tabs .tab').first()).toContainText(
    'prod config ↔ staging config'
  )
})

test('an unnamed side still falls back to the placeholder', async ({ page }) => {
  await pasteNamed(page, { left: 'a', right: 'b', leftName: 'only the left' })
  await expect(page.locator('.pane-labels')).toContainText('only the left')
  await expect(page.locator('.pane-labels')).toContainText('Right (pasted)')
})

test('the names survive a save and reopen', async ({ page }) => {
  await pasteNamed(page, { left: 'a', right: 'b', leftName: 'before', rightName: 'after' })
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Save diff' })
  await dialog.getByLabel('Name', { exact: true }).fill('Named sides')
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()

  await addTab(page).click()
  await pasteNamed(page, { left: 'x', right: 'y' })
  await page.locator('li.diff', { hasText: 'Named sides' }).locator('.stack').click()

  await expect(page.locator('.pane-labels')).toContainText('before')
  await expect(page.locator('.pane-labels')).toContainText('after')
})

test('the names travel with the tab they were typed in', async ({ page }) => {
  await pasteNamed(page, { left: 'a', right: 'b', leftName: 'first-tab' })
  await addTab(page).click()
  await pasteNamed(page, { left: 'c', right: 'd', leftName: 'second-tab' })

  await page.locator('.diff-tabs .tab').first().click()
  await expect(page.locator('.pane-labels')).toContainText('first-tab')
  await page.locator('.diff-tabs .tab').nth(1).click()
  await expect(page.locator('.pane-labels')).toContainText('second-tab')
})
