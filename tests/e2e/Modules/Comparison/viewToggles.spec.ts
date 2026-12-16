import type { Page } from '@playwright/test'
import { clickAppMenuItem, expect, setViewOption, test } from '../../Support/fixtures.ts'

async function pasteCompare(...[page, left, right]: [Page, string, string]): Promise<void> {
  await page.getByRole('button', { name: 'Paste mode' }).click()
  await page.getByPlaceholder('Paste or type the original text').fill(left)
  await page.getByPlaceholder('Paste or type the changed text').fill(right)
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.getByText('What are you comparing?')).toBeHidden()
}

test('ignore-whitespace turns a whitespace-only diff into "No differences"', async ({ page }) => {
  await pasteCompare(page, 'alpha\nbeta', 'alpha \nbeta')
  const identical = page.locator('.diff-viewer .identical-row')
  await expect(identical).toBeHidden()

  await setViewOption(page, 'Ignore whitespace')
  await expect(identical).toContainText('No differences')
})

test('the Paste mode button names its destination so the toggle is explicit', async ({ page }) => {
  const toggle = page.locator('.toolbar [data-action="toggle-paste"]')
  await expect(toggle).toHaveAttribute('aria-label', 'Paste mode')
  await toggle.click()
  await expect(page.getByPlaceholder('Paste or type the original text')).toBeVisible()
  await expect(toggle).toHaveAttribute('aria-label', 'File mode')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-label', 'Paste mode')
  await expect(page.getByPlaceholder('Paste or type the original text')).toBeHidden()
})

test('Swap flips additions and deletions', async ({ app, page }) => {
  await pasteCompare(page, 'a', 'a\nb')
  await expect(page.locator('.status-band .add')).toHaveText('1 added')
  await expect(page.locator('.status-band .del')).toContainText('0 removed')

  await clickAppMenuItem(app, 'Swap Sides')
  await expect(page.locator('.status-band .add')).toHaveText('0 added')
  await expect(page.locator('.status-band .del')).toContainText('1 removed')
})

test('Split view toggles between side-by-side and inline', async ({ page }) => {
  await pasteCompare(page, 'a\nb', 'a\nc')
  // Monaco tags the diff root .side-by-side only when rendering two columns.
  const sideBySide = page.locator('.monaco-diff-editor.side-by-side')
  await expect(sideBySide).toHaveCount(1)

  await setViewOption(page, 'Split view', false)
  await expect(sideBySide).toHaveCount(0)
})

// Below `renderSideBySideInlineBreakpoint` (900px) Monaco went inline on its own,
// so at the minimum window the ticked Split view drew one pane and did nothing.
test('split view survives the narrowest window the app allows', async ({ app, page }) => {
  await pasteCompare(page, 'alpha\nbeta', 'alpha\ngamma')
  const sideBySide = page.locator('.monaco-diff-editor.side-by-side')
  await expect(sideBySide).toHaveCount(1)

  const mainWindow = await app.browserWindow(page)
  const [width, height] = await mainWindow.evaluate((shown: Electron.BrowserWindow) =>
    shown.getMinimumSize()
  )
  if (width === undefined || height === undefined) throw new Error('no minimum size')
  await mainWindow.evaluate(
    (shown: Electron.BrowserWindow, size: Partial<Electron.Rectangle>) => {
      shown.setBounds(size)
    },
    { width, height }
  )
  // Proves the panes are inside the breakpoint, so a raised minimum re-aims this test.
  await expect
    .poll(() => page.locator('.monaco-diff-editor').evaluate((editor) => editor.clientWidth))
    .toBeLessThan(900)

  await expect(sideBySide).toHaveCount(1)

  await setViewOption(page, 'Split view', false)
  await expect(sideBySide).toHaveCount(0)
  await setViewOption(page, 'Split view', true)
  await expect(sideBySide).toHaveCount(1)
})
