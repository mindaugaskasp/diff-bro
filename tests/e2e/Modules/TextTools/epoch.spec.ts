import { expect, openMenu, test } from '../../Support/fixtures.ts'
import { clipboardText } from '../../Support/clipboard.ts'

// The Epoch tool is a rich panel (ToolEpoch), not a Monaco buffer.

test('epoch → date rows render and a row copies to the clipboard', async ({ app, page }) => {
  await openMenu(page, 'Tools', 'Generate', 'Epoch / Date')
  const dlg = page.getByRole('dialog', { name: 'Epoch' })
  await expect(dlg).toBeVisible()

  await dlg.getByLabel('Unix timestamp').fill('0')
  const isoRow = dlg.locator('.te-res', { hasText: 'ISO 8601' })
  await expect(isoRow.locator('.te-res-v')).toHaveText('1970-01-01T00:00:00.000Z')

  await isoRow.getByRole('button').click()
  await expect.poll(() => clipboardText(app)).toBe('1970-01-01T00:00:00.000Z')
})

test('a picked date converts to its Unix timestamp', async ({ page }) => {
  await openMenu(page, 'Tools', 'Generate', 'Epoch / Date')
  const dlg = page.getByRole('dialog', { name: 'Epoch' })
  await dlg.getByLabel('Date and time, as YYYY-MM-DD HH:MM').fill('2025-07-30 13:00')
  const expected = String(Math.floor(Date.parse('2025-07-30T13:00Z') / 1000))
  await expect(dlg.locator('.te-out-v')).toHaveText(expected)
})

test("the native calendar takes the theme's colour scheme", async ({ page }) => {
  await openMenu(page, 'Tools', 'Generate', 'Epoch / Date')
  const picker = page.getByRole('dialog', { name: 'Epoch' }).locator('.te-cal-native')
  const schemeUnder = async (theme: string): Promise<string> => {
    await page.evaluate((id) => {
      document.documentElement.dataset['theme'] = id
    }, theme)
    return picker.evaluate((field) => getComputedStyle(field).colorScheme)
  }
  expect(await schemeUnder('dark')).toBe('dark')
  expect(await schemeUnder('light')).toBe('light')
  expect(await schemeUnder('matrix')).toBe('dark')
})

test('the Unix timestamp field is one control high, never stretched by the fill', async ({
  page
}) => {
  await page.setViewportSize({ width: 1100, height: 760 })
  await openMenu(page, 'Tools', 'Generate', 'Epoch / Date')
  const dlg = page.getByRole('dialog', { name: 'Epoch' })
  const heights = await Promise.all(
    ['Unix timestamp', 'Date and time, as YYYY-MM-DD HH:MM'].map(async (label) => {
      const box = await dlg.getByLabel(label).boundingBox()
      return box?.height
    })
  )
  expect(heights).toEqual([30, 30])
})
