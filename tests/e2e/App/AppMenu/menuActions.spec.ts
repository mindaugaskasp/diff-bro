import type { Page } from '@playwright/test'
import { expect, openMenu, test } from '../../Support/fixtures.ts'
import { clipboardText } from '../../Support/clipboard.ts'

// Native accelerators cannot be synthesised through the renderer, so this drives
// the in-app menu bar, which shares the native menu's action table.
async function pasteCompare(page: Page, left: string, right: string): Promise<void> {
  await page.getByRole('button', { name: 'Paste mode' }).click()
  await page.getByPlaceholder('Paste or type the original text').fill(left)
  await page.getByPlaceholder('Paste or type the changed text').fill(right)
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.getByText('What are you comparing?')).toBeHidden()
}

test('Edit → Paste Mode opens the paste panes', async ({ page }) => {
  await openMenu(page, 'Edit', 'Paste Mode')
  await expect(page.getByPlaceholder('Paste or type the original text')).toBeVisible()
})

test('View → Toggle Light/Dark Theme flips the ground', async ({ page }) => {
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await openMenu(page, 'View', 'Toggle Light/Dark Theme')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})

test('Edit → Copy → Diff as Patch reaches the clipboard', async ({ app, page }) => {
  await pasteCompare(page, 'one\ntwo', 'one\nTWO')
  await openMenu(page, 'Edit', 'Copy', 'Diff as Patch')
  await expect(page.getByText('Unified diff copied to clipboard.')).toBeVisible()
  await expect.poll(() => clipboardText(app)).toContain('@@')
  const clip = await clipboardText(app)
  expect(clip).toContain('+TWO')
})
