import { expect, showPanel, test } from '../../Support/fixtures.ts'
import { clipboardText } from '../../Support/clipboard.ts'

test.beforeEach(async ({ page }) => {
  await showPanel(page, 'snippets')
})

// Its {{language}} / {{file}} / {{concern}} placeholders route Copy through the fill dialog.
const CLAUDE_EXAMPLE = 'Example — Claude review prompt'

test('copying a Claude prompt fills its {{variables}} before copying', async ({ app, page }) => {
  // Listed under both its tags (#121); either row copies the same prompt.
  await page.getByText(CLAUDE_EXAMPLE).first().hover()
  await page.getByRole('button', { name: 'Copy to clipboard' }).click()

  await expect(page.getByRole('button', { name: 'Copy filled' })).toBeVisible()
  for (const [name, filled] of [
    ['language', 'Go'],
    ['file', 'main.go'],
    ['concern', 'data races']
  ] as const) {
    await page.locator('.fill-row', { hasText: name }).getByRole('textbox').fill(filled)
  }
  await page.getByRole('button', { name: 'Copy filled' }).click()

  await expect.poll(() => clipboardText(app)).toContain('Review the Go changes in main.go')
  const clip = await clipboardText(app)
  expect(clip).toContain('data races')
  expect(clip).not.toContain('{{')
})
