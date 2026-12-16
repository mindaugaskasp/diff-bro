import type { Locator, Page } from '@playwright/test'
import { clickAppMenuItem, enterPasteMode, expect, test } from '../../Support/fixtures.ts'

interface Shape {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

async function openSaveDialog(page: Page): Promise<Locator> {
  await enterPasteMode(page)
  await page.getByPlaceholder('Paste or type the original text').fill('a\n')
  await page.getByPlaceholder('Paste or type the changed text').fill('b\n')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  return page.getByRole('dialog', { name: 'Save diff' })
}

const shape = (dialog: Locator): Promise<Shape> =>
  dialog.evaluate((element) => {
    const { x, y, width, height } = element.getBoundingClientRect()
    return { x, y, width, height }
  })

test('one control decides how long a diff is kept, and picking in it keeps the dialog still', async ({
  page
}) => {
  const dialog = await openSaveDialog(page)
  const keep = dialog.getByLabel('Keep')
  await expect(dialog.getByRole('checkbox')).toHaveCount(0)
  await expect(keep).toHaveValue('1')
  const resting = await shape(dialog)

  await keep.selectOption({ label: 'Until I delete it' })
  expect(await shape(dialog)).toEqual(resting)

  await keep.selectOption({ label: '1 week' })
  await expect(keep).toHaveValue('168')
  expect(await shape(dialog)).toEqual(resting)
})

test('a diff kept until it is deleted reopens that way', async ({ app, page }) => {
  const dialog = await openSaveDialog(page)
  await dialog.getByLabel('Keep').selectOption({ label: 'Until I delete it' })
  await dialog.getByLabel('Name', { exact: true }).fill('Kept')
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('li.diff', { hasText: 'Kept' })).toBeVisible()

  await clickAppMenuItem(app, 'Swap Sides')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const again = page.getByRole('dialog', { name: 'Update diff' })
  await expect(again.getByLabel('Keep')).toHaveValue('0')
})
