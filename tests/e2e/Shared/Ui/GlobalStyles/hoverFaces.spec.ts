import type { Locator, Page } from '@playwright/test'
import { enterPasteMode, expect, paneLabel, test } from '../../../Support/fixtures.ts'

// These float over code, so a translucent hover face lets the code run behind the label.
const settledFaceOf = (control: Locator): Promise<string> =>
  control.evaluate(async (element) => {
    await Promise.all(element.getAnimations().map((animation) => animation.finished))
    return getComputedStyle(element).backgroundColor
  })

const expectOpaqueWash = async (control: Locator): Promise<void> => {
  const rest = await settledFaceOf(control)
  await control.hover()
  const hovered = await settledFaceOf(control)
  expect(hovered).not.toBe(rest)
  expect(hovered).not.toMatch(/\/|rgba/)
}

async function compare(page: Page): Promise<void> {
  await enterPasteMode(page)
  await page.getByPlaceholder('Paste or type the original text').fill('one\ntwo')
  await page.getByPlaceholder('Paste or type the changed text').fill('one\nTWO')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.getByText('What are you comparing?')).toBeHidden()
}

test('a hovered pane label stays opaque over the code', async ({ page }) => {
  await compare(page)
  await expectOpaqueWash(paneLabel(page, 'left'))
})

test('the hovered presentation exit stays opaque over the code', async ({ page }) => {
  await compare(page)
  await page.getByTestId('toolbar-present').click()
  await expectOpaqueWash(page.getByRole('button', { name: 'Exit presentation mode' }))
})
