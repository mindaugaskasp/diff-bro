import { expect, openSettingsPage, test } from '../../Support/fixtures.ts'

test('the Logs pane has one filled button, and it is Save', async ({ page }) => {
  const dialog = await openSettingsPage(page, 'Logs')
  await expect(dialog.locator('.settings-pane .dialog-note')).toHaveText(
    'Unexpected errors are written to this folder.'
  )
  await expect(dialog.locator('.settings-pane .btn-primary')).toHaveCount(0)
  await expect(dialog.locator(':scope > .dialog-actions .btn-primary')).toHaveText('Save')
})

test('the log folder’s buttons run from the left edge under the path, Change folder… first', async ({
  page
}) => {
  const dialog = await openSettingsPage(page, 'Logs')
  const pane = dialog.locator('.settings-pane')
  await expect(pane.locator('.folder-actions button')).toHaveText([
    'Change folder…',
    'Show in folder',
    'Use default',
    'Delete logs'
  ])
  const measured = await pane.evaluate((root) => {
    const boxOf = (selector: string): DOMRect => {
      const found = root.querySelector(selector)
      if (!found) throw new Error(`nothing matches ${selector}`)
      return found.getBoundingClientRect()
    }
    const path = boxOf('.path')
    const buttons = [...root.querySelectorAll('.folder-actions button')].map((button) =>
      button.getBoundingClientRect()
    )
    return {
      pathLeft: path.left,
      pathBottom: path.bottom,
      lefts: buttons.map((button) => button.left),
      tops: buttons.map((button) => button.top)
    }
  })
  expect(measured.lefts[0]).toBeCloseTo(measured.pathLeft, 0)
  expect(measured.lefts).toEqual(measured.lefts.toSorted((a, b) => a - b))
  expect(new Set(measured.tops).size).toBe(1)
  expect(Math.min(...measured.tops)).toBeGreaterThanOrEqual(measured.pathBottom)
})

test('nothing in the Logs pane is drawn over its text', async ({ page }) => {
  const dialog = await openSettingsPage(page, 'Logs')
  const covered = await dialog.locator('.settings-pane').evaluate((pane) => {
    const rows = [...pane.querySelectorAll('.dialog-actions, .folder-actions')].map((row) =>
      row.getBoundingClientRect()
    )
    return [...pane.querySelectorAll('p, .path')]
      .filter((line) => {
        const text = line.getBoundingClientRect()
        return rows.some(
          (row) =>
            text.top < row.bottom - 1 &&
            text.bottom > row.top + 1 &&
            text.left < row.right &&
            text.right > row.left
        )
      })
      .map((line) => line.textContent.trim().slice(0, 40))
  })
  expect(covered).toEqual([])
})
