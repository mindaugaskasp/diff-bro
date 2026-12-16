import { expect, showPanel, test } from '../../Support/fixtures.ts'
import { clipboardText } from '../../Support/clipboard.ts'

test.beforeEach(async ({ page }) => {
  await showPanel(page, 'snippets')
})

// The copied notice firing is not enough: a renderer navigator.clipboard write is
// refused by the deny-all permission handler, so only reading main's clipboard back
// proves the copyText -> clipboard:write round trip.
test('copying a snippet writes its content to the OS clipboard', async ({ app, page }) => {
  const row = page.getByText('Example — Mermaid diagram', { exact: true })
  await expect(row).toBeVisible()

  await row.hover()
  await page.getByRole('button', { name: 'Copy to clipboard' }).click()
  await expect(page.locator('.sidebar-notice')).toContainText('Copied Snippet')

  await expect.poll(() => clipboardText(app)).toContain('flowchart TD')
  const clip = await clipboardText(app)
  expect(clip).toContain('Encrypted at rest, like every snippet')
})
