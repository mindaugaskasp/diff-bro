import { expect, test } from '../../Support/fixtures.ts'

// Share saves first, then with no trusted keys drops into the one-time key setup; rendering
// it asks main for this install's fingerprint, which creates its keypair in safeStorage.
test('sharing with no trusted keys walks through first-time key setup', async ({ page }) => {
  // Parallel workers share the network; anyone on it would be listed as Nearby instead.
  await page.evaluate(() => window.api.updateSharing({ isEnabled: false }))
  await page.getByRole('button', { name: 'Paste mode' }).click()
  await page.getByPlaceholder('Paste or type the original text').fill('before')
  await page.getByPlaceholder('Paste or type the changed text').fill('after')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()

  await page.getByRole('button', { name: 'Share', exact: true }).click()
  const save = page.getByRole('dialog', { name: 'Share diff — step 1 of 2: save it' })
  await expect(save).toBeVisible()
  await save.getByRole('button', { name: 'Next: choose recipient' }).click()

  const setup = page.getByRole('dialog', { name: 'Share diff — one-time setup' })
  await expect(setup).toBeVisible()
  // Exact: each heading is a substring of its button's label ("Add their key…").
  await expect(setup.getByText('Give them your key', { exact: true })).toBeVisible()
  await expect(setup.getByText('Add their key', { exact: true })).toBeVisible()
})
