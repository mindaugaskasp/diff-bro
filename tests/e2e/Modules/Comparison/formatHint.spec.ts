import type { Page } from '@playwright/test'
import { expect, test } from '../../Support/fixtures.ts'

// One merged banner above the diff, formatting one side or both, then clearing
// itself — never two stacked strips.
async function pasteCompare(...[page, left, right]: [Page, string, string]): Promise<void> {
  await page.getByRole('button', { name: 'Paste mode' }).click()
  await page.getByPlaceholder('Paste or type the original text').fill(left)
  await page.getByPlaceholder('Paste or type the changed text').fill(right)
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.getByText('What are you comparing?')).toBeHidden()
}

// The banner is a `div.hint`; the ShortcutBar's chips are `span.hint`.
test('minified JSON offers to format, and formatting clears the banner', async ({ page }) => {
  await pasteCompare(page, '{"b":2,"a":1}', 'plain text')

  const banner = page.locator('div.hint')
  await expect(banner).toContainText('Left looks like JSON')

  await banner.getByRole('button', { name: 'Format' }).click()
  await expect(page.getByText('"b": 2').first()).toBeVisible()
  await expect(page.locator('div.hint')).toBeHidden()
})

test('two minified sides show ONE merged banner and Format both cleans them up', async ({
  page
}) => {
  await pasteCompare(page, '{"b":2,"a":1}', '{"d":4,"c":3}')

  const banner = page.locator('div.hint')
  await expect(banner).toHaveCount(1)
  await expect(banner).toContainText('Both sides look like JSON')

  await banner.getByRole('button', { name: 'Format both' }).click()
  await expect(page.getByText('"a": 1').first()).toBeVisible()
  await expect(page.getByText('"c": 3').first()).toBeVisible()
  await expect(page.locator('div.hint')).toBeHidden()
})

test('Dismiss hides the banner without changing the content', async ({ page }) => {
  await pasteCompare(page, '{"x":1,"y":2}', 'plain text')
  const banner = page.locator('div.hint')
  await expect(banner).toContainText('Left looks like JSON')

  await banner.getByRole('button', { name: 'Dismiss' }).click()
  await expect(page.locator('div.hint')).toBeHidden()
  await expect(page.getByText('{"x":1,"y":2}').first()).toBeVisible()
})
