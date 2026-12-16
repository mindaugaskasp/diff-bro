import { expect, openSettingsPage, stubMessageBox, test } from '../../Support/fixtures.ts'

// A Vue template does not resolve `window`, so only a click in a launched app proves the buttons reach window.api.
test('the terminal-command buttons actually reach the installer', async ({ app, page }) => {
  // Installing writes an executable onto PATH, so main confirms first.
  await stubMessageBox(app)
  await openSettingsPage(page, 'Terminal')

  const install = page.getByRole('button', { name: /^(Install|Reinstall)$/ })
  await expect(install).toBeVisible()
  await install.click()

  await expect(page.locator('.badge', { hasText: 'installed' })).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Something went wrong' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Remove' }).click()
  await expect(page.locator('.badge', { hasText: 'installed' })).toHaveCount(0)
  await expect(page.getByRole('dialog', { name: 'Something went wrong' })).toHaveCount(0)
})
