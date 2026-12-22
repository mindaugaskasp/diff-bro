import { expect, openSettingsPage, test } from '../../Support/fixtures.ts'

// The folder's buttons took the dialog's sticky action-row rule and sat over the line below them.
test('nothing in the Storage pane is drawn over its text', async ({ page }) => {
  const dialog = await openSettingsPage(page, 'Storage')
  const covered = await dialog.locator('.settings-pane').evaluate((pane) => {
    const rows = [...pane.querySelectorAll('.dialog-actions, .folder-actions')].map((row) =>
      row.getBoundingClientRect()
    )
    return [...pane.querySelectorAll('p')]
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

test('the data folder is shown under the name the row menus use', async ({ page }) => {
  const dialog = await openSettingsPage(page, 'Storage')
  const buttons = dialog.locator('.settings-pane .folder-actions').first().getByRole('button')
  await expect(buttons.filter({ hasText: /^Show in folder$/ })).toHaveCount(1)
  await expect(buttons.filter({ hasText: /Reveal/ })).toHaveCount(0)
})

test('the pane has one filled button, and it is Save', async ({ page }) => {
  const dialog = await openSettingsPage(page, 'Storage')
  await expect(dialog.locator('.settings-pane .btn-primary')).toHaveCount(0)
  await expect(dialog.locator(':scope > .dialog-actions .btn-primary')).toHaveText('Save')
})
