import type { Locator, Page } from '@playwright/test'
import { expect, openMenu, test } from '../../Support/fixtures.ts'

async function openShortcuts(page: Page): Promise<Locator> {
  await openMenu(page, 'Help', 'Keyboard Shortcuts')
  const dialog = page.getByRole('dialog', { name: 'Keyboard shortcuts' })
  await expect(dialog).toBeVisible()
  return dialog
}

interface Placed {
  readonly left: number
  readonly top: number
  readonly rowLefts: readonly number[]
}

const placedGroups = (dialog: Locator): Promise<Placed[]> =>
  dialog.locator('.group').evaluateAll((groups) =>
    groups.map((group) => ({
      left: Math.round(group.getBoundingClientRect().left),
      top: Math.round(group.getBoundingClientRect().top),
      rowLefts: [...group.querySelectorAll('li')].map((row) =>
        Math.round(row.getBoundingClientRect().left)
      )
    }))
  )

const columnsOf = (groups: readonly Placed[]): number[] => [
  ...new Set(groups.map((group) => group.left))
]

test('the shortcuts fill two columns, with no group cut in two and nothing to scroll', async ({
  page
}) => {
  const dialog = await openShortcuts(page)
  await expect(dialog.getByRole('searchbox', { name: 'Filter shortcuts' })).toBeFocused()
  await expect(dialog).not.toContainText('Shortcuts for')

  const groups = await placedGroups(dialog)
  const columns = columnsOf(groups)
  expect(columns).toHaveLength(2)
  const tops = columns.map((left) =>
    Math.min(...groups.filter((group) => group.left === left).map((group) => group.top))
  )
  expect(tops[0]).toBe(tops[1])
  for (const group of groups) expect(new Set(group.rowLefts).size).toBe(1)

  const overflow = await dialog
    .locator('.dialog-body')
    .evaluate((body) => body.scrollHeight - body.clientHeight)
  expect(overflow).toBeLessThanOrEqual(0)
})

test('a dialog narrower than 560px lists the shortcuts in one column', async ({ page }) => {
  const dialog = await openShortcuts(page)
  const setWidth = (width: number): Promise<void> =>
    dialog.evaluate((panel, pixels) => {
      panel.setAttribute('style', `width: ${String(pixels)}px`)
    }, width)
  await setWidth(540)
  expect(columnsOf(await placedGroups(dialog))).toHaveLength(1)
  await setWidth(580)
  expect(columnsOf(await placedGroups(dialog))).toHaveLength(2)
})

test('the filter narrows the rows by label or key, and Escape empties it first', async ({
  page
}) => {
  const dialog = await openShortcuts(page)
  const filter = dialog.getByRole('searchbox', { name: 'Filter shortcuts' })
  const rows = dialog.locator('.group li')
  const everyRow = await rows.count()
  expect(everyRow).toBeGreaterThan(30)

  await page.keyboard.type('SWAP')
  await expect(rows).toHaveCount(1)
  await expect(rows.locator('.label')).toHaveText('Swap sides')
  await expect(dialog.locator('.group')).toHaveCount(1)

  await filter.fill('shift+tab')
  await expect(rows).toHaveCount(1)
  await expect(rows.locator('kbd')).toContainText('Shift+Tab')

  const heightOf = (): Promise<number> =>
    dialog.evaluate((shown) => shown.getBoundingClientRect().height)
  const narrowed = await heightOf()
  await filter.fill('zzzz')
  await expect(rows).toHaveCount(0)
  await expect(dialog.getByText('No matches', { exact: true })).toBeVisible()
  expect(
    Math.abs((await heightOf()) - narrowed),
    'filtering never resizes the dialog'
  ).toBeLessThanOrEqual(1)

  await page.keyboard.press('Escape')
  await expect(filter).toHaveValue('')
  await expect(rows).toHaveCount(everyRow)
  await expect(dialog).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
})
